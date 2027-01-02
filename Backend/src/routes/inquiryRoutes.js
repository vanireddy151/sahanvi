const express = require("express");
const Inquiry = require("../models/Inquiry");
const { requireAdmin } = require("../middleware/auth");
const rateLimit = require("../middleware/rateLimit");
const { handle, text, readSource } = require("../utils/http");

const router = express.Router();

router.get("/", requireAdmin, handle(async (req, res) => {
  res.json(await Inquiry.find().sort({ createdAt: -1 }).limit(500));
}));

router.post("/", rateLimit({ max: 10, minutes: 15 }), handle(async (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  await Inquiry.create({
    name: text(name, 200),
    email: text(email, 200),
    phone: text(phone, 200),
    subject: text(subject, 200),
    message: text(message, 3000),
    cameFrom: readSource(req.body.cameFrom)
  });
  res.status(201).json({ message: "Inquiry received." });
}));

module.exports = router;
