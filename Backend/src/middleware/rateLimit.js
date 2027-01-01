// In-memory limiter: enough for a single server instance.
function rateLimit({ max, minutes }) {
  const hits = new Map();
  const windowMs = minutes * 60 * 1000;

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt < now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    let entry = hits.get(key);
    if (!entry || entry.resetAt < now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.status(429).json({ message: `Too many attempts. Please try again in ${minutes} minutes.` });
      return;
    }
    next();
  };
}

module.exports = rateLimit;
