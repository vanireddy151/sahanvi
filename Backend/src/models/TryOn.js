const mongoose = require("mongoose");

// One paid "see it on you" picture. The customer's photo and the finished
// picture are never stored here or anywhere else on our side.
const tryOnSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sareeCode: { type: String, default: "" },
    price: { type: Number, required: true },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: "" },
    // ready: paid and unused, so it can be used or refunded.
    state: {
      type: String,
      enum: ["awaiting_payment", "ready", "working", "done", "refunding", "refunded"],
      default: "awaiting_payment"
    },
    jobId: { type: String, default: "" },
    startedAt: Date,
    doneAt: Date,
    // When the customer said the photo is their own and they are 18 or older.
    agreedAt: Date,
    error: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("TryOn", tryOnSchema);
