const express = require("express");
const Saree = require("../models/Saree");
const { requireAdmin } = require("../middleware/auth");
const uploadMemory = require("../middleware/uploadMemory");
const { publicFilter, expireHolds } = require("../services/orders");
const { uploadImage, sareeFields, publicSaree, PUBLIC_VENDOR } = require("../services/sarees");
const { handle, fail, text } = require("../utils/http");
const { makeStyled } = require("../services/styled");

const router = express.Router();

router.get("/", handle(async (req, res) => {
  await expireHolds();
  const sarees = await Saree.find(publicFilter()).sort({ createdAt: -1 }).populate(PUBLIC_VENDOR).lean();
  res.json(sarees.map(publicSaree));
}));

router.get("/code/:code", handle(async (req, res) => {
  const saree = await Saree.findOne({
    code: text(req.params.code, 40).toUpperCase(),
    availability: { $ne: "hidden" },
    reviewStatus: { $nin: ["pending", "rejected"] }
  }).populate(PUBLIC_VENDOR).lean();
  if (!saree) fail(404, "Saree not found");
  res.json(publicSaree(saree));
}));

router.post("/upload-image", requireAdmin, uploadMemory.single("image"), handle(async (req, res) => {
  if (!req.file) fail(400, "An image file is required.");
  const result = await uploadImage(req.file.buffer, "sahanvi/sarees");
  res.status(201).json({ url: result.secure_url, publicId: result.public_id });
}));

router.post("/styled-photo", requireAdmin, handle(async (req, res) => {
  res.status(201).json(await makeStyled(req.body, { isAdmin: true }));
}));

const adminExtras = (body) => ({
  vendorId: text(body.vendorId, 60),
  vendorName: text(body.vendorName, 80),
  isNewArrival: body.isNewArrival !== "false" && body.isNewArrival !== false,
  availability: text(body.availability, 20) || "available"
});

router.post("/", requireAdmin, uploadMemory.none(), handle(async (req, res) => {
  const fields = sareeFields(req.body);
  if (!fields.code) fail(400, "Please enter a saree code.");
  const saree = await Saree.create({ ...fields, ...adminExtras(req.body), reviewStatus: "approved" });
  res.status(201).json(saree);
}));

router.put("/", requireAdmin, uploadMemory.none(), handle(async (req, res) => {
  const id = text(req.body.id || req.body._id, 40);
  const fields = sareeFields(req.body);
  const query = /^[a-f\d]{24}$/i.test(id) ? { _id: id } : { code: fields.code };
  const saree = await Saree.findOneAndUpdate(query, { ...fields, ...adminExtras(req.body) }, { returnDocument: "after", runValidators: true });
  if (!saree) fail(404, "Saree not found");
  res.json(saree);
}));

module.exports = router;
