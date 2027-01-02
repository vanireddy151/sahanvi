const express = require("express");
const Vendor = require("../models/Vendor");
const Saree = require("../models/Saree");
const Order = require("../models/Order");
const Fulfilment = require("../models/Fulfilment");
const { requireAdmin } = require("../middleware/auth");
const orders = require("../services/orders");
const { videoLink } = require("../services/returnVideo");
const { standardBands, saveStandardBands, readBands } = require("../services/commission");
const payouts = require("../services/payouts");
const { sendRefund } = require("../services/refunds");
const { documentLink } = require("../services/applications");
const { open } = require("../utils/secretBox");
const { sendEmail, frontendUrl } = require("../utils/email");
const { handle, fail, text } = require("../utils/http");

const router = express.Router();
router.use(requireAdmin);

router.get("/commission", handle(async (req, res) => {
  res.json(await standardBands());
}));

router.put("/commission", handle(async (req, res) => {
  res.json((await saveStandardBands(readBands(req.body.bands))).bands);
}));

router.get("/vendors", handle(async (req, res) => {
  res.json(await Vendor.find().sort({ createdAt: -1 }).populate("user", "name email"));
}));

router.patch("/vendors/:id", handle(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id).populate("user", "email");
  if (!vendor) fail(404, "Seller not found.");
  const previous = vendor.status;
  if (req.body.checks !== undefined) vendor.checks = Array.isArray(req.body.checks) ? [...new Set(req.body.checks)] : [];
  if (req.body.status !== undefined) vendor.status = req.body.status;
  if (vendor.status === "approved" && previous !== "approved" && (!vendor.bank?.verified || Vendor.CHECKS.some((check) => !vendor.checks.includes(check)))) {
    fail(409, "Finish every check, including the bank account, before approving this seller.");
  }
  if (vendor.status === "rejected" && previous !== "rejected" && !text(req.body.statusNote)) fail(400, "Please tell the seller what to correct.");
  if (req.body.statusNote !== undefined) vendor.statusNote = text(req.body.statusNote, 500);
  // An empty list returns the seller to the standard commission.
  if (req.body.commissionBands !== undefined) {
    vendor.commissionBands = Array.isArray(req.body.commissionBands) && !req.body.commissionBands.length ? [] : readBands(req.body.commissionBands);
  }
  if (req.body.routeAccountId !== undefined) {
    const account = text(req.body.routeAccountId, 40);
    if (account && !/^acc_[A-Za-z0-9]{10,30}$/.test(account)) fail(400, "A Razorpay account ID starts with acc_. Please check it.");
    vendor.routeAccountId = account;
  }
  await vendor.save();

  // A suspended seller's sarees leave the shop; nothing is deleted.
  if (vendor.status !== "approved" && previous === "approved") {
    await Saree.updateMany({ vendor: vendor._id, availability: "available" }, { availability: "hidden" });
  }
  if (vendor.status === "rejected" && previous !== "rejected") {
    sendEmail({
      to: vendor.user?.email,
      subject: "Your Sahanvi seller application needs changes",
      heading: "Please correct your application",
      paragraphs: [`Hello ${vendor.contactName}, we could not approve ${vendor.shopName} yet.`, vendor.statusNote, "You can correct the details and send it again."],
      button: { url: `${frontendUrl()}/sell#apply`, label: "Correct my application" }
    });
  }
  if (vendor.status === "approved" && previous !== "approved") {
    sendEmail({
      to: vendor.user?.email,
      subject: "Your Sahanvi seller account is approved",
      heading: "Welcome to Sahanvi",
      paragraphs: [`Hello ${vendor.contactName}, ${vendor.shopName} is approved. You can now add your sarees.`],
      button: { url: `${frontendUrl()}/vendor`, label: "Open seller dashboard" }
    });
  }
  res.json(vendor);
}));

router.get("/vendors/:id/bank", handle(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id).select("+bank.accountNumberEnc +application.panEnc +application.panCard +application.bankProof");
  if (!vendor?.bank?.accountNumberEnc) fail(404, "This seller has not added bank details.");
  res.set("Cache-Control", "no-store");
  res.json({
    accountHolder: vendor.bank.accountHolder,
    accountNumber: open(vendor.bank.accountNumberEnc),
    ifsc: vendor.bank.ifsc,
    verified: vendor.bank.verified,
    updatedAt: vendor.bank.updatedAt,
    pan: vendor.application?.panEnc ? open(vendor.application.panEnc) : "",
    panCard: documentLink(vendor.application?.panCard),
    bankProof: documentLink(vendor.application?.bankProof)
  });
}));

// `updatedAt` ties the approval to the details the admin actually looked at.
router.post("/vendors/:id/bank/verify", handle(async (req, res) => {
  const seen = new Date(req.body.updatedAt);
  if (Number.isNaN(seen.getTime())) fail(400, "Please view the bank details first.");
  const vendor = await Vendor.findOneAndUpdate(
    { _id: req.params.id, "bank.updatedAt": seen },
    { "bank.verified": true },
    { returnDocument: "after" }
  );
  if (!vendor) fail(409, "The bank details changed. Please check them again.");
  res.json(vendor);
}));

router.get("/sarees", handle(async (req, res) => {
  res.json(await Saree.find().sort({ createdAt: -1 }).populate("vendor", "shopName"));
}));

router.patch("/sarees/:id", handle(async (req, res) => {
  const update = {};
  if (req.body.reviewStatus !== undefined) {
    update.reviewStatus = req.body.reviewStatus;
    update.reviewNote = text(req.body.reviewNote, 500);
    if (update.reviewStatus === "rejected" && !update.reviewNote) fail(400, "Please tell the seller what to change.");
  }
  if (req.body.availability !== undefined) update.availability = req.body.availability;
  const saree = await Saree.findByIdAndUpdate(req.params.id, update, { returnDocument: "after", runValidators: true }).populate("vendor", "shopName");
  if (!saree) fail(404, "Saree not found");
  res.json(saree);
}));

router.get("/orders", handle(async (req, res) => {
  await orders.expireHolds();
  const paid = await Order.find({ paymentStatus: { $in: ["paid", "processing", "needs_refund"] } })
    .sort({ createdAt: -1 })
    .select("-razorpaySignature")
    .lean();
  const fulfilments = await Fulfilment.find().populate("vendor", "shopName bank status routeAccountId pickupAddress phone").lean();
  res.json(
    paid.map((order) => ({
      ...order,
      fulfilments: fulfilments
        .filter((fulfilment) => String(fulfilment.order) === String(order._id))
        .map((fulfilment) => ({ ...fulfilment, payoutState: orders.payoutState(fulfilment) }))
    }))
  );
}));

// Orders placed before the marketplace have no fulfilment records.
router.post("/orders/:id/dispatch", handle(async (req, res) => {
  const courierName = text(req.body.courierName, 80);
  const trackingNumber = text(req.body.trackingNumber, 80);
  if (!courierName || !trackingNumber) fail(400, "Courier name and tracking number are required.");
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, customer: null, guest: { $ne: true } },
    { dispatchStatus: "dispatched", courierName, trackingNumber, dispatchedAt: new Date(), status: "Dispatched" },
    { returnDocument: "after" }
  );
  if (!order) fail(404, "Order not found.");
  sendEmail({
    to: order.customerEmail,
    subject: "Your Sahanvi order has been dispatched",
    heading: "Your order is on its way",
    paragraphs: [`Hello ${order.customerName}, your order is on its way with ${courierName}.`, `Tracking number: ${trackingNumber}`]
  });
  res.json({ message: "Marked as dispatched." });
}));

router.post("/fulfilments/:id/dispatch", handle(async (req, res) => {
  await orders.dispatch({ _id: req.params.id }, req.body);
  res.json({ message: "Marked as dispatched." });
}));

router.post("/fulfilments/:id/delivered", handle(async (req, res) => {
  await orders.markDelivered({ _id: req.params.id }, "admin");
  res.json({ message: "Marked as delivered." });
}));

router.get("/fulfilments/:id/return-video", handle(async (req, res) => {
  const fulfilment = await Fulfilment.findById(req.params.id).select("returnRequest");
  if (!fulfilment?.returnRequest?.video?.id) fail(404, "There is no video for this return.");
  res.json({ url: videoLink(fulfilment.returnRequest.video) });
}));

router.post("/fulfilments/:id/return", handle(async (req, res) => {
  const decision = req.body.decision;
  if (!["approved", "rejected"].includes(decision)) fail(400, "Please approve or reject the return.");
  const fulfilment = await Fulfilment.findOneAndUpdate(
    { _id: req.params.id, "returnRequest.status": "requested" },
    {
      "returnRequest.status": decision,
      "returnRequest.note": text(req.body.note, 500),
      "returnRequest.resolvedAt": new Date(),
      ...(decision === "approved" ? { status: "returned" } : {})
    },
    { returnDocument: "after" }
  );
  if (!fulfilment) fail(409, "This return has already been handled.");
  res.json({ message: `Return ${decision}.` });
}));

// Gives the customer back the full price and GST for this part of the order.
router.post("/fulfilments/:id/refund", handle(async (req, res) => {
  if (!(await sendRefund(req.params.id))) fail(409, "This refund has already been sent, or the return is not approved.");
  const { refund } = await Fulfilment.findById(req.params.id);
  if (refund.state === "failed") fail(502, refund.error);
  res.json({ message: refund.state === "done" ? "Refund sent to the customer." : "The refund is on its way to the customer." });
}));

// Sends one payout through Razorpay: a withdrawal that failed, or one asked for
// before the seller had a Razorpay account.
router.post("/fulfilments/:id/send-payout", handle(async (req, res) => {
  const started = await payouts.sendPayout(req.params.id, ["", null, "failed"]);
  if (!started) fail(409, "This cannot be sent now. Check that the seller is approved, their bank is verified and their Razorpay account is added.");
  const { payout } = await Fulfilment.findById(req.params.id);
  if (payout.state === "failed") fail(502, payout.error);
  res.json({ message: payout.state === "paid" ? "Payment sent to the seller." : "Payment is on its way to the seller." });
}));

// Records a bank transfer the admin has already made. The conditions are part
// of the update, so a payout can only ever be recorded once.
router.post("/fulfilments/:id/payout", handle(async (req, res) => {
  const reference = text(req.body.reference, 80);
  if (!reference) fail(400, "Please enter the bank transfer reference (UTR).");
  const current = await Fulfilment.findById(req.params.id).populate("vendor", "bank");
  if (!current?.vendor) fail(404, "Payout not found.");
  if (!current.vendor.bank?.verified) fail(409, "Verify this seller's bank details before paying.");

  const paid = await Fulfilment.findOneAndUpdate(
    {
      _id: current._id,
      status: "delivered",
      "payout.paidAt": null,
      "payout.state": { $in: ["", null, "failed"] },
      "payout.releaseAt": { $lte: new Date() },
      "returnRequest.status": { $in: ["", null, "rejected"] }
    },
    {
      "payout.state": "paid",
      "payout.paidAt": new Date(),
      "payout.reference": reference,
      "payout.paidBy": req.user._id,
      "payout.accountLast4": current.vendor.bank.last4
    },
    { returnDocument: "after" }
  );
  if (!paid) fail(409, "This payout is not ready, is already being sent, or has been paid.");
  res.json({ message: "Payout recorded." });
}));

module.exports = router;
