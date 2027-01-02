const express = require("express");
const Order = require("../models/Order");
const Fulfilment = require("../models/Fulfilment");
const { requireUser, optionalUser } = require("../middleware/auth");
const rateLimit = require("../middleware/rateLimit");
const orders = require("../services/orders");
const { guestSession } = require("../services/guests");
const { signatureMatches, paymentSigned } = require("../services/razorpay");
const tryon = require("../services/tryon");
const { uploadPermit, readVideo } = require("../services/returnVideo");
const { handleTransferEvent } = require("../services/payouts");
const { refundDueBy, handleRefundEvent } = require("../services/refunds");
const { handle, fail, text } = require("../utils/http");

const router = express.Router();

// Guests have no account to hold responsible, so they are limited more tightly:
// each attempt reserves stock for a while.
const limitGuests = rateLimit({ max: 15, minutes: 15 });
const guestLimit = (req, res, next) => (req.user ? next() : limitGuests(req, res, next));

router.post("/checkout", optionalUser, guestLimit, handle(async (req, res) => {
  res.status(201).json(await orders.startCheckout(req.user, req.body));
}));

router.post("/verify", optionalUser, handle(async (req, res) => {
  const razorpayOrderId = text(req.body.razorpay_order_id, 80);
  const paymentId = text(req.body.razorpay_payment_id, 80);
  const signature = text(req.body.razorpay_signature, 200);
  if (!razorpayOrderId || !paymentId || !signature) fail(400, "Missing payment details.");
  if (!paymentSigned(razorpayOrderId, paymentId, signature)) {
    fail(400, "Payment signature could not be verified.");
  }
  // A guest has no login yet. The signature above, which only Razorpay can
  // make, shows that this browser completed the payment.
  const mine = await Order.exists({ razorpayOrderId, $or: [{ guest: true }, ...(req.user ? [{ customer: req.user._id }] : [])] });
  if (!mine) fail(404, "We could not find this order.");

  const order = await orders.recordPayment({ razorpayOrderId, paymentId, signature });
  const session = order.guest && !req.user ? await guestSession(order) : {};
  res.json({ orderNumber: order.orderNumber, paymentStatus: order.paymentStatus, ...session });
}));

// Razorpay calls this directly, so an order is recorded even when the customer
// closes the browser right after paying. Needs the raw body (see app.js).
const webhook = handle(async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) fail(503, "Webhook is not configured.");
  if (!Buffer.isBuffer(req.body) || !signatureMatches(secret, req.body, req.headers["x-razorpay-signature"])) fail(400, "Invalid signature.");

  const event = JSON.parse(req.body.toString("utf8"));
  const payment = event.payload?.payment?.entity;
  if (event.event === "payment.captured" && payment?.order_id) {
    const known = await Order.exists({ razorpayOrderId: String(payment.order_id), $or: [{ customer: { $ne: null } }, { guest: true }] });
    if (known) await orders.recordPayment({ razorpayOrderId: String(payment.order_id), paymentId: String(payment.id) });
    else await tryon.recordPayment({ razorpayOrderId: String(payment.order_id), paymentId: String(payment.id) });
  }
  if (["transfer.processed", "transfer.failed"].includes(event.event)) await handleTransferEvent(event.payload?.transfer?.entity);
  if (["refund.processed", "refund.failed"].includes(event.event)) await handleRefundEvent(event.payload?.refund?.entity);
  res.json({ received: true });
});

router.get("/orders", requireUser, handle(async (req, res) => {
  res.json(await orders.customerOrders(req.user));
}));

async function ownFulfilment(req) {
  const fulfilment = await Fulfilment.findById(req.params.id);
  if (!fulfilment || !(await orders.userOwnsOrder(req.user, fulfilment.order))) fail(404, "Order not found.");
  return fulfilment;
}

router.post("/fulfilments/:id/received", requireUser, handle(async (req, res) => {
  const fulfilment = await ownFulfilment(req);
  await orders.markDelivered({ _id: fulfilment._id }, "customer");
  res.json({ message: "Thank you for confirming." });
}));

const canStillReturn = (fulfilment) =>
  fulfilment.status === "delivered" && fulfilment.returnUntil > new Date() && !fulfilment.returnRequest?.status;

router.post("/fulfilments/:id/return-video", requireUser, rateLimit({ max: 15, minutes: 15 }), handle(async (req, res) => {
  const fulfilment = await ownFulfilment(req);
  if (!canStillReturn(fulfilment)) fail(409, "The return window for this order has closed, or a return was already requested.");
  res.json(uploadPermit(fulfilment._id));
}));

router.post("/fulfilments/:id/return", requireUser, handle(async (req, res) => {
  const fulfilment = await ownFulfilment(req);
  const reasonType = text(req.body.reasonType, 80);
  const reason = text(req.body.reason, 1500);
  if (!reasonType || !reason) fail(400, "Please tell us the reason for the return.");
  if (!canStillReturn(fulfilment)) fail(409, "The return window for this order has closed, or a return was already requested.");
  if (!req.body.unused) fail(400, "We can only accept a saree that has not been used or draped, in its original Sahanvi packing.");
  const video = await readVideo(fulfilment._id, req.body.videoId);

  const updated = await Fulfilment.findOneAndUpdate(
    {
      _id: fulfilment._id,
      status: "delivered",
      returnUntil: { $gt: new Date() },
      "returnRequest.status": { $in: ["", null] }
    },
    { returnRequest: { status: "requested", reasonType, reason, video, requestedAt: new Date() }, "refund.dueBy": refundDueBy(new Date()) }
  );
  if (!updated) fail(409, "The return window for this order has closed, or a return was already requested.");
  res.status(201).json({ message: "Return request received." });
}));

module.exports = { router, webhook };
