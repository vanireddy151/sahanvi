// Express 4 does not catch rejected promises; this forwards them.
const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

const text = (value, max = 500) => String(value ?? "").trim().slice(0, max);

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

module.exports = { handle, fail, text, escapeHtml };
