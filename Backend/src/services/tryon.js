const crypto = require("crypto");
const Saree = require("../models/Saree");
const TryOn = require("../models/TryOn");
const { startPicture, checkPicture } = require("./fashn");
const { createRazorpayOrder, publicFilter } = require("./orders");
const { razorpay, UNCLEAR_AFTER_MS } = require("./razorpay");
const { fail, text } = require("../utils/http");

const STUCK_AFTER_MS = 5 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const TRY_AGAIN = "The picture could not be made just now. You have not lost your payment: please try again in a few minutes.";

// Off until the owner has added both the FASHN key and a price.
function settings() {
  const price = Number(process.env.TRYON_PRICE);
  const pictures = Number(process.env.TRYON_PICTURES || 5);
  const ok = process.env.FASHN_API_KEY && [price, pictures].every((value) => Number.isInteger(value) && value > 0);
  return ok ? { enabled: true, price, pictures } : { enabled: false };
}

// FASHN keeps a finished picture for an hour, so it can be shown again.
const isRecent = ({ state, jobId, doneAt }) => ["ready", "done"].includes(state) && Boolean(jobId) && doneAt > new Date(Date.now() - HOUR);

const show = (pass) => {
  const { _id, state, price, sareeCode, error, pictures, used } = pass;
  return { _id, state, price, sareeCode, error, used, left: pictures - used, recent: isRecent(pass) };
};

async function findSaree(code) {
  const saree = await Saree.findOne({ code: text(code, 40).toUpperCase(), ...publicFilter() });
  if (!saree || !/^https:\/\//.test(saree.imageUrl)) fail(404, "This saree cannot be tried on.");
  return saree;
}

// Safe to call more than once. Does nothing for payments that are not ours.
const recordPayment = ({ razorpayOrderId, paymentId }) =>
  TryOn.findOneAndUpdate({ razorpayOrderId, state: "awaiting_payment" }, { state: "ready", razorpayPaymentId: paymentId }, { returnDocument: "after" });

// Finds payments whose confirmation never reached us, such as when the browser
// was closed straight after paying.
async function findLostPayments(user) {
  const waiting = await TryOn.find({ user: user._id, state: "awaiting_payment", createdAt: { $gt: new Date(Date.now() - 24 * HOUR) } }).sort({ createdAt: -1 }).limit(3);
  await Promise.all(waiting.map(async ({ razorpayOrderId }) => {
    const { items = [] } = await razorpay("GET", `/orders/${encodeURIComponent(razorpayOrderId)}/payments`).catch(() => ({}));
    const paid = items.find((payment) => payment.status === "captured");
    if (paid) await recordPayment({ razorpayOrderId, paymentId: paid.id });
  }));
}

// What the customer can still use: packs with pictures left, one being made, or
// one whose last picture can still be fetched.
async function passes(user) {
  await findLostPayments(user);
  const list = await TryOn.find({
    user: user._id,
    $or: [{ state: { $in: ["ready", "working", "refunding"] } }, { state: "done", doneAt: { $gt: new Date(Date.now() - HOUR) } }]
  }).sort({ updatedAt: -1 });
  return list.map(show);
}

async function start(user, code) {
  const { enabled, price, pictures } = settings();
  if (!enabled) fail(503, "Try-on is not available yet.");
  const saree = await findSaree(code);
  const unused = await TryOn.findOne({ user: user._id, state: "ready" });
  if (unused) return { pass: show(unused) };

  const { keyId, razorpayOrder } = await createRazorpayOrder(price, `TRY${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}`.toUpperCase());
  const pass = await TryOn.create({ user: user._id, sareeCode: saree.code, price, pictures, razorpayOrderId: razorpayOrder.id });
  return { pass: show(pass), keyId, order: razorpayOrder };
}

async function make(user, id, { code, agreed, photo }) {
  if (!settings().enabled) fail(503, "Try-on is not available right now. You can ask for your money back.");
  if (String(agreed) !== "true") fail(400, "Please confirm that the photo is yours and that you are 18 or older.");
  if (!photo) fail(400, "Please choose a photo.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(photo.mimetype)) fail(400, "Please use a JPG or PNG photo.");
  const saree = await findSaree(code);

  const startedAt = new Date();
  const claimed = await TryOn.findOneAndUpdate(
    { _id: id, user: user._id, state: "ready" },
    { state: "working", sareeCode: saree.code, startedAt, agreedAt: startedAt, jobId: "", doneAt: null, error: "" },
    { returnDocument: "after" }
  );
  if (!claimed) fail(409, "A picture is already being made, or this pack has been used.");

  try {
    const jobId = await startPicture(photo, saree.imageUrl);
    return show(await TryOn.findOneAndUpdate({ _id: id, startedAt }, { jobId }, { returnDocument: "after" }));
  } catch (error) {
    console.error("Try-on did not start:", error.message);
    await TryOn.updateOne({ _id: id, state: "working", startedAt }, { state: "ready" });
    return fail(502, TRY_AGAIN);
  }
}

async function giveBack(pass, error) {
  const updated = await TryOn.findOneAndUpdate({ _id: pass._id, state: "working", startedAt: pass.startedAt }, { state: "ready", jobId: "", error }, { returnDocument: "after" });
  return show(updated || (await TryOn.findById(pass._id)));
}

async function result(user, id) {
  const pass = await TryOn.findOne({ _id: id, user: user._id });
  if (!pass) fail(404, "We could not find this try-on.");
  if (pass.state !== "working" && !isRecent(pass)) return show(pass);
  const stuck = Date.now() - pass.startedAt > STUCK_AFTER_MS;
  if (!pass.jobId) return stuck ? giveBack(pass, TRY_AGAIN) : show(pass);

  let found;
  try {
    found = await checkPicture(pass.jobId);
  } catch (error) {
    console.error("Try-on check:", error.message);
    return pass.state === "working" && stuck ? giveBack(pass, TRY_AGAIN) : show(pass);
  }
  if (found.image) {
    // Counted once, however many times the picture is asked for.
    await TryOn.updateOne(
      { _id: id, state: "working", jobId: pass.jobId },
      { $inc: { used: 1 }, state: pass.used + 1 >= pass.pictures ? "done" : "ready", doneAt: new Date() }
    );
    return { ...show(await TryOn.findById(id)), image: found.image };
  }
  if (pass.state !== "working") return show(pass);
  if (found.problem) return giveBack(pass, found.problem);
  // Made, but deleted before the customer ever saw it.
  if (found.expired) return giveBack(pass, "Your last picture was deleted before you saw it. Please make it again.");
  return stuck ? giveBack(pass, TRY_AGAIN) : show(pass);
}

// Only a pack that has not produced a picture can be refunded.
async function refund(user, id) {
  const unclear = { state: "refunding", startedAt: { $lt: new Date(Date.now() - UNCLEAR_AFTER_MS) } };
  const claimed = await TryOn.findOneAndUpdate(
    { _id: id, user: user._id, used: 0, $or: [{ state: "ready" }, unclear] },
    { state: "refunding", startedAt: new Date() },
    { returnDocument: "after" }
  );
  if (!claimed) fail(409, "This try-on has been used, or its refund has already started.");

  const path = `/payments/${encodeURIComponent(claimed.razorpayPaymentId)}`;
  try {
    const payment = await razorpay("GET", path);
    if (!payment.amount_refunded) await razorpay("POST", `${path}/refund`, { amount: claimed.price * 100, notes: { tryon: String(claimed._id) } });
  } catch (error) {
    console.error("Try-on refund:", error.message);
    if (error.refused) await TryOn.updateOne({ _id: id, state: "refunding" }, { state: "ready" });
    fail(502, "The refund did not go through yet. Please try again in a few minutes, or contact us.");
  }
  return show(await TryOn.findOneAndUpdate({ _id: id }, { state: "refunded" }, { returnDocument: "after" }));
}

module.exports = { settings, passes, start, recordPayment, make, result, refund };
