const express = require("express");
const crypto = require("crypto");
const Order = require("../models/Order");
const Fulfilment = require("../models/Fulfilment");
const { requireUser } = require("../middleware/auth");
const orders = require("../services/orders");
const { handleTransferEvent } = require("../services/payouts");
const { refundDueBy, handleRefundEvent } = require("../services/refunds");
const { handle, fail, text } = require("../utils/http");

const router = express.Router();

function signatureMatches(secret, content, provided) {
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(content).digest("hex"));
  const actual = Buffer.from(String(provided || ""));
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

router.post("/checkout", requireUser, handle(async (req, res) => {
  res.status(201).json(await orders.startCheckout(req.user, req.body));
}));

router.post("/verify", requireUser, handle(async (req, res) => {
  const razorpayOrderId = text(req.body.razorpay_order_id, 80);
  const paymentId = text(req.body.razorpay_payment_id, 80);
  const signature = text(req.body.razorpay_signature, 200);
  if (!razorpayOrderId || !paymentId || !signature) fail(400, "Missing payment details.");
  if (!signatureMatches(process.env.RAZORPAY_KEY_SECRET || fail(500, "Payments are not configured."), `${razorpayOrderId}|${paymentId}`, signature)) {
    fail(400, "Payment signature could not be verified.");
  }
  if (!(await Order.exists({ razorpayOrderId, customer: req.user._id }))) fail(404, "We could not find this order.");

  const order = await orders.recordPayment({ razorpayOrderId, paymentId, signature });
  res.json({ orderNumber: order.orderNumber, paymentStatus: order.paymentStatus });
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
    const known = await Order.exists({ razorpayOrderId: String(payment.order_id), customer: { $ne: null } });
    if (known) await orders.recordPayment({ razorpayOrderId: String(payment.order_id), paymentId: String(payment.id) });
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

router.post("/fulfilments/:id/return", requireUser, handle(async (req, res) => {
  const fulfilment = await ownFulfilment(req);
  const reasonType = text(req.body.reasonType, 80);
  const reason = text(req.body.reason, 1500);
  if (!reasonType || !reason) fail(400, "Please tell us the reason for the return.");

  const updated = await Fulfilment.findOneAndUpdate(
    {
      _id: fulfilment._id,
      status: "delivered",
      returnUntil: { $gt: new Date() },
      "returnRequest.status": { $in: ["", null] }
    },
    { returnRequest: { status: "requested", reasonType, reason, requestedAt: new Date() }, "refund.dueBy": refundDueBy(new Date()) }
  );
  if (!updated) fail(409, "The return window for this order has closed, or a return was already requested.");
  res.status(201).json({ message: "Return request received." });
}));

module.exports = { router, webhook };
