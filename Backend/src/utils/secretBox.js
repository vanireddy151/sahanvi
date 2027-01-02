const crypto = require("crypto");

// AES-256-GCM for bank account numbers and social media access keys. There is deliberately no
// fallback key: without BANK_DATA_KEY the server refuses to store them.
function key() {
  const secret = process.env.BANK_DATA_KEY || "";
  if (secret.length < 32) {
    throw Object.assign(new Error("These details cannot be saved safely yet: BANK_DATA_KEY is not set on the server."), { status: 503 });
  }
  return crypto.createHash("sha256").update(secret).digest();
}

function seal(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(String(text), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")).join(".");
}

function open(sealed) {
  const [iv, tag, data] = String(sealed).split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

module.exports = { seal, open };
