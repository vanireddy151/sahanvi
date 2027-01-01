const crypto = require("crypto");
const Look = require("../models/Look");
const Saree = require("../models/Saree");
const TryOn = require("../models/TryOn");
const { makePicture, isOurPhoto, geminiKey } = require("./gemini");
const { createRazorpayOrder, publicFilter } = require("./orders");
const { razorpay, UNCLEAR_AFTER_MS } = require("./razorpay");
const { fail, text } = require("../utils/http");

const DAY = 24 * 60 * 60 * 1000;
const KEEP_DAYS = 7;
const STUCK_AFTER_MS = 5 * 60 * 1000;
const MOST_AT_ONCE = 30;
const NOT_MADE = "The picture could not be made. Please try another photo.";

// Off until the owner has added both the Google key and a price.
function settings() {
  // Typed by hand on the host, so "₹49" and stray quotes or spaces are fine.
  const number = (value) => Number(String(value || "").replace(/[₹"'\s]/g, "")) || 0;
  const price = number(process.env.TRYON_PRICE);
  const pictures = number(process.env.TRYON_PICTURES) || 5;
  const isCount = (value) => Number.isInteger(value) && value > 0;
  // Names only, never values: tells the owner what still has to be set.
  const missing = [!geminiKey() && "GEMINI_API_KEY", !isCount(price) && "TRYON_PRICE", !isCount(pictures) && "TRYON_PICTURES"].filter(Boolean);
  return missing.length ? { enabled: false, missing } : { enabled: true, price, pictures, keepDays: KEEP_DAYS };
}

const showPack = (pack) => pack && { _id: pack._id, state: pack.state, price: pack.price, used: pack.used, left: pack.pictures - pack.used };
const findPack = (user) => TryOn.findOne({ user: user._id, state: "ready", $expr: { $lt: ["$used", "$pictures"] } }).sort({ createdAt: 1 });

// Safe to call more than once. Does nothing for payments that are not ours.
const recordPayment = ({ razorpayOrderId, paymentId }) =>
  TryOn.findOneAndUpdate({ razorpayOrderId, state: "awaiting_payment" }, { state: "ready", razorpayPaymentId: paymentId }, { returnDocument: "after" });

// Finds payments whose confirmation never reached us, such as when the browser
// was closed straight after paying.
async function findLostPayments(user) {
  const waiting = await TryOn.find({ user: user._id, state: "awaiting_payment", createdAt: { $gt: new Date(Date.now() - DAY) } }).sort({ createdAt: -1 }).limit(3);
  await Promise.all(waiting.map(async ({ razorpayOrderId }) => {
    const { items = [] } = await razorpay("GET", `/orders/${encodeURIComponent(razorpayOrderId)}/payments`).catch(() => ({}));
    const paid = items.find((payment) => payment.status === "captured");
    if (paid) await recordPayment({ razorpayOrderId, paymentId: paid.id });
  }));
}

// Only the first call for a picture changes it, so it is given back once.
async function failLook(id, error) {
  const look = await Look.findOneAndUpdate({ _id: id, state: "making" }, { state: "failed", error, expiresAt: new Date(Date.now() + DAY) });
  if (look) await TryOn.updateOne({ _id: look.pack }, { $inc: { used: -1 } });
}

// A restart loses pictures that were being made. Give them back.
async function failStuckLooks(filter = {}) {
  const stuck = await Look.find({ ...filter, state: "making", createdAt: { $lt: new Date(Date.now() - STUCK_AFTER_MS) } }).select("_id");
  for (const { _id } of stuck) await failLook(_id, NOT_MADE);
}

async function library(user) {
  await Promise.all([findLostPayments(user), failStuckLooks({ user: user._id })]);
  const [pack, refunding, looks] = await Promise.all([
    findPack(user),
    TryOn.findOne({ user: user._id, state: "refunding" }),
    // MongoDB clears old pictures about once a minute; never show one late.
    Look.find({ user: user._id, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }).select("sareeCode sareeName state error expiresAt").sort({ createdAt: -1 })
  ]);
  return { pack: showPack(pack || refunding), looks };
}

async function start(user) {
  const { enabled, price, pictures } = settings();
  if (!enabled) fail(503, "The Trial Room is not open yet.");
  const unused = await findPack(user);
  if (unused) return { pack: showPack(unused) };
  const { keyId, razorpayOrder } = await createRazorpayOrder(price, `TRY${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}`.toUpperCase());
  await TryOn.create({ user: user._id, price, pictures, razorpayOrderId: razorpayOrder.id });
  return { keyId, order: razorpayOrder };
}

async function finishLook(look, photo, saree) {
  try {
    const { image, problem } = await makePicture(photo, [saree.imageUrl, saree.palluImageUrl, saree.borderImageUrl, saree.bodyImageUrl].filter(isOurPhoto));
    if (!image) return await failLook(look._id, problem || NOT_MADE);
    return await Look.updateOne({ _id: look._id, state: "making" }, { state: "ready", image, expiresAt: new Date(Date.now() + KEEP_DAYS * DAY) });
  } catch (error) {
    console.error("Try-on failed:", error.message);
    return failLook(look._id, NOT_MADE).catch((problem) => console.error("Try-on give-back:", problem.message));
  }
}

// Starts one picture for each chosen saree and answers at once.
async function make(user, { codes, agreed, photo }) {
  const { enabled, pictures } = settings();
  if (!enabled) fail(503, "The Trial Room is closed right now. You can ask for your money back.");
  if (String(agreed) !== "true") fail(400, "Please confirm that the photo is yours and that you are 18 or older.");
  if (!photo) fail(400, "Please add your photo.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(photo.mimetype)) fail(400, "Please use a JPG or PNG photo.");

  const wanted = [...new Set(text(codes, 2000).toUpperCase().split(",").map((code) => code.trim()).filter(Boolean))];
  if (!wanted.length || wanted.length > pictures) fail(400, `Please choose 1 to ${pictures} sarees.`);
  const sarees = (await Saree.find({ code: { $in: wanted }, ...publicFilter() })).filter((saree) => isOurPhoto(saree.imageUrl));
  const missing = wanted.filter((code) => !sarees.some((saree) => saree.code === code));
  if (missing.length) fail(409, `These sarees cannot be tried on now: ${missing.join(", ")}. Please remove them.`);
  if ((await Look.countDocuments({ state: "making" })) + sarees.length > MOST_AT_ONCE) fail(503, "The Trial Room is busy. Please try again in a few minutes.");

  const pack = await TryOn.findOneAndUpdate(
    { user: user._id, state: "ready", $expr: { $lte: [{ $add: ["$used", sarees.length] }, "$pictures"] } },
    { $inc: { used: sarees.length } },
    { sort: { createdAt: 1 } }
  );
  if (!pack) {
    const left = showPack(await findPack(user))?.left;
    fail(409, left ? `You have ${left} picture${left === 1 ? "" : "s"} left. Please choose fewer sarees.` : "Please pay for a new pack first.");
  }

  let looks;
  try {
    looks = await Look.insertMany(sarees.map((saree) => ({ user: user._id, pack: pack._id, sareeCode: saree.code, sareeName: saree.name, agreedAt: new Date() })));
  } catch (error) {
    await TryOn.updateOne({ _id: pack._id }, { $inc: { used: -sarees.length } });
    throw error;
  }
  looks.forEach((look) => finishLook(look, photo, sarees.find((saree) => saree.code === look.sareeCode)));
  return { making: looks.length };
}

async function picture(user, id) {
  const look = await Look.findOne({ _id: id, user: user._id, state: "ready", expiresAt: { $gt: new Date() } }).select("image");
  if (!look) fail(404, "This picture has been deleted.");
  return { image: look.image };
}

async function remove(user, id) {
  const { deletedCount } = await Look.deleteOne({ _id: id, user: user._id, state: { $ne: "making" } });
  if (!deletedCount) fail(404, "This picture is still being made, or has already been deleted.");
}

// Only a pack that has not produced a picture can be refunded.
async function refund(user, id) {
  const unclear = { state: "refunding", refundStartedAt: { $lt: new Date(Date.now() - UNCLEAR_AFTER_MS) } };
  const claimed = await TryOn.findOneAndUpdate(
    { _id: id, user: user._id, used: 0, $or: [{ state: "ready" }, unclear] },
    { state: "refunding", refundStartedAt: new Date() },
    { returnDocument: "after" }
  );
  if (!claimed) fail(409, "This pack has been used, or its refund has already started.");

  const path = `/payments/${encodeURIComponent(claimed.razorpayPaymentId)}`;
  try {
    const payment = await razorpay("GET", path);
    if (!payment.amount_refunded) await razorpay("POST", `${path}/refund`, { amount: claimed.price * 100, notes: { tryon: String(claimed._id) } });
  } catch (error) {
    console.error("Try-on refund:", error.message);
    if (error.refused) await TryOn.updateOne({ _id: id, state: "refunding" }, { state: "ready" });
    fail(502, "The refund did not go through yet. Please try again in a few minutes, or contact us.");
  }
  return showPack(await TryOn.findOneAndUpdate({ _id: id }, { state: "refunded" }, { returnDocument: "after" }));
}

module.exports = { settings, library, start, recordPayment, make, picture, remove, refund, failStuckLooks };
