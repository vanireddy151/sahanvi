const mongoose = require("mongoose");

// One per vendor per order. `vendor: null` means Sahanvi's own stock.
const fulfilmentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    orderNumber: { type: String, required: true },
    // Short number written on the parcel, such as SH10001. See services/labels.js.
    labelNumber: { type: String },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", default: null, index: true },
    items: [
      {
        _id: false,
        saree: { type: mongoose.Schema.Types.ObjectId, ref: "Saree" },
        code: String,
        name: String,
        image: String,
        unitPrice: Number,
        quantity: Number,
        commissionRate: { type: Number, default: 0 },
        commission: { type: Number, default: 0 }
      }
    ],
    subtotal: { type: Number, required: true },
    gst: { type: Number, default: 0 },
    commission: { type: Number, default: 0 },
    vendorAmount: { type: Number, default: 0 },
    status: { type: String, enum: ["to_dispatch", "dispatched", "delivered", "returned"], default: "to_dispatch", index: true },
    courierName: { type: String, default: "" },
    trackingNumber: { type: String, default: "" },
    dispatchedAt: Date,
    deliveredAt: Date,
    deliveredBy: { type: String, enum: ["customer", "admin", ""], default: "" },
    returnRequest: {
      status: { type: String, enum: ["", "requested", "approved", "rejected"], default: "" },
      reasonType: { type: String, default: "" },
      reason: { type: String, default: "" },
      // The customer opening the parcel. Empty on returns from before it was needed.
      video: { id: { type: String, default: "" }, format: { type: String, default: "" } },
      requestedAt: Date,
      resolvedAt: Date,
      note: { type: String, default: "" }
    },
    returnUntil: Date,
    refund: {
      dueBy: Date,
      state: { type: String, enum: ["", "sending", "sent", "done", "failed"], default: "" },
      startedAt: Date,
      refundId: { type: String, default: "" },
      refundedAt: Date,
      error: { type: String, default: "" }
    },
    payout: {
      releaseAt: Date,
      state: { type: String, enum: ["", "sending", "sent", "paid", "failed"], default: "" },
      requestedAt: Date,
      startedAt: Date,
      transferId: { type: String, default: "" },
      error: { type: String, default: "" },
      paidAt: Date,
      reference: { type: String, default: "" },
      paidBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      accountLast4: { type: String, default: "" }
    }
  },
  { timestamps: true }
);

fulfilmentSchema.index({ order: 1, vendor: 1 }, { unique: true });
fulfilmentSchema.index({ labelNumber: 1 }, { unique: true, partialFilterExpression: { labelNumber: { $type: "string" } } });

module.exports = mongoose.model("Fulfilment", fulfilmentSchema);
