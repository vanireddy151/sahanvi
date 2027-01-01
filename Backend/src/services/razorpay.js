const crypto = require("crypto");
const { fail } = require("../utils/http");

function signatureMatches(secret, content, provided) {
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(content).digest("hex"));
  const actual = Buffer.from(String(provided || ""));
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// Only Razorpay, who shares the secret, can sign a completed payment.
const paymentSigned = (orderId, paymentId, signature) =>
  signatureMatches(process.env.RAZORPAY_KEY_SECRET || fail(500, "Payments are not configured."), `${orderId}|${paymentId}`, signature);

// `refused` marks an error where Razorpay definitely did nothing. Any other
// error is unclear: the request may have gone through.
async function razorpay(method, path, body) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw Object.assign(new Error(data?.error?.description || "Razorpay did not respond."), { refused: response.status >= 400 && response.status < 500 });
  }
  return data;
}

// An unclear result is left alone this long before Razorpay is asked about it.
const UNCLEAR_AFTER_MS = 5 * 60 * 1000;

async function findOnPayment(paymentId, kind, fulfilmentId) {
  const { items = [] } = await razorpay("GET", `/payments/${encodeURIComponent(paymentId)}/${kind}`);
  const ours = items.filter((item) => item.notes?.fulfilment === String(fulfilmentId));
  return ours.find((item) => item.status !== "failed") || ours[0] || null;
}

module.exports = { signatureMatches, paymentSigned, razorpay, findOnPayment, UNCLEAR_AFTER_MS };
