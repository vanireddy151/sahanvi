const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, default: "" },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    guest: { type: Boolean, default: false },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true, lowercase: true, trim: true },
    customerPhone: { type: String, required: true },
    address: { type: String, required: true },
    items: [
      {
        name: String,
        code: String,
        price: String,
        image: String,
        saree: { type: mongoose.Schema.Types.ObjectId, ref: "Saree" },
        vendor: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", default: null },
        unitPrice: Number,
        quantity: { type: Number, default: 1 }
      }
    ],
    subtotal: { type: Number, required: true },
    gst: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: "" },
    razorpaySignature: { type: String, default: "" },
    // needs_refund: money arrived after the stock hold lapsed and the saree
    // had been sold to someone else.
    paymentStatus: {
      type: String,
      enum: ["awaiting_payment", "processing", "paid", "expired", "needs_refund"],
      default: "paid",
      index: true
    },
    holdExpiresAt: Date,
    // The post or ad that brought the customer, such as "facebook-<id>".
    cameFrom: { type: String, default: "", index: true },
    status: { type: String, default: "Order placed" },
    // Used only by orders placed before the marketplace; newer ones track
    // delivery on Fulfilment.
    dispatchStatus: { type: String, enum: ["pending", "dispatched"], default: "pending" },
    courierName: { type: String, default: "" },
    trackingNumber: { type: String, default: "" },
    dispatchedAt: { type: Date }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
