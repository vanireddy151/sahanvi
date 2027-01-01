const mongoose = require("mongoose");

// A paid pack of "see it on you" pictures. The pictures themselves are Looks.
const tryOnSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    price: { type: Number, required: true },
    pictures: { type: Number, required: true },
    // Counted when a picture starts, and given back if it cannot be made.
    used: { type: Number, default: 0 },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: "" },
    state: { type: String, enum: ["awaiting_payment", "ready", "refunding", "refunded"], default: "awaiting_payment" },
    refundStartedAt: Date
  },
  { timestamps: true }
);

module.exports = mongoose.model("TryOn", tryOnSchema);
