const express = require("express");
const TryOn = require("../models/TryOn");
const { requireUser } = require("../middleware/auth");
const rateLimit = require("../middleware/rateLimit");
const uploadMemory = require("../middleware/uploadMemory");
const tryon = require("../services/tryon");
const { paymentSigned } = require("../services/razorpay");
const { handle, fail, text } = require("../utils/http");

const router = express.Router();

router.get("/config", (req, res) => res.json(tryon.settings()));

router.use(requireUser);
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.get("/library", handle(async (req, res) => res.json(await tryon.library(req.user))));
router.get("/looks/:id", handle(async (req, res) => res.json(await tryon.picture(req.user, req.params.id))));
router.delete("/looks/:id", handle(async (req, res) => {
  await tryon.remove(req.user, req.params.id);
  res.json({ message: "Picture deleted." });
}));

router.post("/start", rateLimit({ max: 20, minutes: 15 }), handle(async (req, res) => res.status(201).json(await tryon.start(req.user))));

router.post("/verify", handle(async (req, res) => {
  const razorpayOrderId = text(req.body.razorpay_order_id, 80);
  const paymentId = text(req.body.razorpay_payment_id, 80);
  if (!razorpayOrderId || !paymentId || !paymentSigned(razorpayOrderId, paymentId, req.body.razorpay_signature)) fail(400, "Payment signature could not be verified.");
  if (!(await TryOn.exists({ razorpayOrderId, user: req.user._id }))) fail(404, "We could not find this payment.");
  await tryon.recordPayment({ razorpayOrderId, paymentId });
  res.json({ message: "Payment received." });
}));

router.post("/make", rateLimit({ max: 30, minutes: 15 }), uploadMemory.single("photo"), handle(async (req, res) => {
  res.status(202).json(await tryon.make(req.user, { codes: req.body.codes, agreed: req.body.agreed, photo: req.file }));
}));

router.post("/:id/refund", handle(async (req, res) => res.json(await tryon.refund(req.user, req.params.id))));

module.exports = router;
