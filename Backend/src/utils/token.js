const crypto = require("crypto");

const LIFETIME_SECONDS = 7 * 24 * 60 * 60;

function secret() {
  if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET is missing. Add it to Backend/.env.");
  return process.env.AUTH_SECRET;
}

const sign = (body) => crypto.createHmac("sha256", secret()).update(body).digest("base64url");

const signToken = (payload) => {
  const exp = Math.floor(Date.now() / 1000) + LIFETIME_SECONDS;
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString("base64url");
  return `${body}.${sign(body)}`;
};

const verifyToken = (token) => {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;

  const [body, signature] = token.split(".");
  const provided = Buffer.from(signature);
  const expected = Buffer.from(sign(body));
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
};

module.exports = {
  signToken,
  verifyToken
};
