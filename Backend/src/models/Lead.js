const mongoose = require("mongoose");

// Someone who showed interest in buying, whichever way it reached us.
const leadSchema = new mongoose.Schema(
  {
    // For example "message:<id>", so the same thing is never listed twice.
    key: { type: String, required: true, unique: true },
    source: { type: String, enum: ["message", "checkout", "trial", "instagram", "facebook", "ad_form", "manual"], required: true },
    at: { type: Date, required: true, index: true },
    name: { type: String, default: "" },
    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    text: { type: String, default: "" },
    sarees: [{ _id: false, code: String, name: String }],
    value: { type: Number, default: 0 },
    link: { type: String, default: "" },
    cameFrom: { type: String, default: "" },
    status: { type: String, enum: ["new", "contacted", "interested", "bought", "not_interested"], default: "new", index: true },
    note: { type: String, default: "" },
    followUp: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Lead", leadSchema);
