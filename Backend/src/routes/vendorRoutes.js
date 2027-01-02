const express = require("express");
const Vendor = require("../models/Vendor");
const Saree = require("../models/Saree");
const Order = require("../models/Order");
const Fulfilment = require("../models/Fulfilment");
const User = require("../models/User");
const { requireUser, requireVendor, requireApprovedVendor } = require("../middleware/auth");
const rateLimit = require("../middleware/rateLimit");
const uploadMemory = require("../middleware/uploadMemory");
const orders = require("../services/orders");
const { uploadImage, sareeFields, parseStock, parsePrice } = require("../services/sarees");
const { withdraw } = require("../services/payouts");
const { makeStyled } = require("../services/styled");
const { bandsFor } = require("../services/commission");
const { folderFor, readProfile, readBank, readApplication, checkGstMatchesPan } = require("../services/applications");
const { open } = require("../utils/secretBox");
const { sendEmail, frontendUrl } = require("../utils/email");
const { handle, fail, text } = require("../utils/http");

const router = express.Router();

router.use(requireUser);

// Photos are uploaded while the form is being filled in, before there is a
// seller account. Documents are stored privately and never get a public link.
router.post("/application-photo", rateLimit({ max: 40, minutes: 60 }), uploadMemory.single("image"), handle(async (req, res) => {
  if (!req.file) fail(400, "An image file is required.");
  if (req.query.kind === "document") {
    const result = await uploadImage(req.file.buffer, folderFor(req.user), { type: "authenticated" });
    res.status(201).json({ id: result.public_id, format: result.format });
    return;
  }
  const result = await uploadImage(req.file.buffer, folderFor(req.user));
  res.status(201).json({ url: result.secure_url });
}));

// Also used to send a rejected application again with corrections.
router.post("/apply", handle(async (req, res) => {
  if (req.user.role === "admin") fail(400, "Please use a separate account for selling.");
  if (!req.user.emailVerified) fail(403, "Please set your password from the email we sent you, then sign in to apply.");
  const existing = await Vendor.findOne({ user: req.user._id });
  if (existing && existing.status !== "rejected") fail(409, "You have already applied.");

  const fields = { ...readApplication(req.body, req.user), status: "pending", statusNote: "", checks: [] };
  const vendor = existing || new Vendor({ user: req.user._id });
  vendor.set(fields);
  await vendor.save();
  await User.updateOne({ _id: req.user._id }, { role: "vendor" });

  const admins = await User.find({ role: "admin" }).select("email");
  for (const { email } of admins) {
    sendEmail({
      to: email,
      subject: `New seller application: ${vendor.shopName}`,
      heading: "A new seller has applied",
      paragraphs: [`${vendor.shopName}, ${vendor.pickupAddress.city}. Contact: ${vendor.contactName}, ${vendor.phone}.`],
      button: { url: `${frontendUrl()}/admin#sellers`, label: "Check the application" }
    });
  }
  res.status(201).json(await Vendor.findById(vendor._id));
}));

router.use(requireVendor);

router.get("/me", handle(async (req, res) => {
  res.json({ ...req.vendor.toObject(), commissionBands: await bandsFor(req.vendor) });
}));

router.put("/me", handle(async (req, res) => {
  const fields = readProfile(req.body);
  if (fields.gstin && fields.gstin !== req.vendor.gstin) {
    const { application } = await Vendor.findById(req.vendor._id).select("+application.panEnc");
    checkGstMatchesPan(fields.gstin, open(application.panEnc));
  }
  req.vendor.set(fields);
  res.json(await req.vendor.save());
}));

router.put("/me/bank", handle(async (req, res) => {
  req.vendor.bank = readBank(req.body);
  await req.vendor.save();
  res.json(await Vendor.findById(req.vendor._id));
}));

router.post("/me/upload-image", requireApprovedVendor, uploadMemory.single("image"), handle(async (req, res) => {
  if (!req.file) fail(400, "An image file is required.");
  const result = await uploadImage(req.file.buffer, `sahanvi/vendors/${req.vendor._id}`);
  res.status(201).json({ url: result.secure_url });
}));

router.get("/me/sarees", handle(async (req, res) => {
  res.json(await Saree.find({ vendor: req.vendor._id }).sort({ createdAt: -1 }));
}));

router.post("/me/withdraw", handle(async (req, res) => {
  if (req.vendor.status !== "approved") fail(403, "Your shop is paused. Please call Sahanvi about your balance.");
  if (!req.vendor.bank?.verified) fail(409, "You can withdraw once Sahanvi has verified your bank account.");
  const amount = await withdraw(req.vendor);
  if (!amount) fail(409, "There is nothing to withdraw yet.");
  res.json({ amount, message: `Withdrawal of ₹${amount.toLocaleString("en-IN")} requested. It will be paid to your account ending ${req.vendor.bank.last4}.` });
}));

router.post("/me/styled-photo", requireApprovedVendor, handle(async (req, res) => {
  res.status(201).json(await makeStyled(req.body, { id: req.vendor._id }));
}));

const newCode = () => `SV${Date.now().toString(36)}${Math.random().toString(36).slice(2, 4)}`.toUpperCase();

router.post("/me/sarees", requireApprovedVendor, handle(async (req, res) => {
  const fields = sareeFields(req.body);
  const saree = await Saree.create({ ...fields, code: newCode(), vendor: req.vendor._id, reviewStatus: "pending" });
  res.status(201).json(saree);
}));

// New photos or wording go back for review. Price and stock alone do not.
router.put("/me/sarees/:id", requireApprovedVendor, handle(async (req, res) => {
  const { code, ...fields } = sareeFields(req.body);
  const saree = await Saree.findOneAndUpdate(
    { _id: req.params.id, vendor: req.vendor._id },
    { ...fields, reviewStatus: "pending", reviewNote: "" },
    { returnDocument: "after", runValidators: true }
  );
  if (!saree) fail(404, "Saree not found");
  res.json(saree);
}));

router.patch("/me/sarees/:id", requireApprovedVendor, handle(async (req, res) => {
  const update = {};
  if (req.body.price !== undefined) update.price = parsePrice(req.body.price);
  if (req.body.stock !== undefined) update.stock = parseStock(req.body.stock);
  if (req.body.availability !== undefined) {
    if (!["available", "hidden"].includes(req.body.availability)) fail(400, "Unknown availability.");
    update.availability = req.body.availability;
  }
  const saree = await Saree.findOneAndUpdate({ _id: req.params.id, vendor: req.vendor._id }, update, { returnDocument: "after" });
  if (!saree) fail(404, "Saree not found");
  res.json(saree);
}));

router.get("/me/orders", handle(async (req, res) => {
  const fulfilments = await Fulfilment.find({ vendor: req.vendor._id })
    .sort({ createdAt: -1 })
    .populate({ path: "order", model: Order, select: "customerName customerPhone address createdAt" })
    .lean();
  res.json(fulfilments.map((fulfilment) => ({ ...fulfilment, payoutState: orders.payoutState(fulfilment) })));
}));

router.post("/me/orders/:id/dispatch", handle(async (req, res) => {
  await orders.dispatch({ _id: req.params.id, vendor: req.vendor._id }, req.body);
  res.json({ message: "Marked as dispatched. The customer has been emailed the tracking details." });
}));

module.exports = router;
