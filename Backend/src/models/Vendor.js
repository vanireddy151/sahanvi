const mongoose = require("mongoose");
const { bandSchema } = require("../services/commission");

// Everything the admin must confirm before a seller is approved. The bank
// account is confirmed separately, as bank.verified.
const CHECKS = ["phone", "identity", "address", "craft"];

const documentSchema = new mongoose.Schema({ id: String, format: String }, { _id: false });

const vendorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    shopName: { type: String, required: true, trim: true, maxlength: 80 },
    contactName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, match: /^[6-9]\d{9}$/ },
    craft: { type: String, trim: true, default: "", maxlength: 120 },
    about: { type: String, trim: true, default: "", maxlength: 800 },
    gstin: { type: String, trim: true, uppercase: true, default: "" },
    application: {
      businessType: { type: String, default: "" },
      source: { type: String, default: "" },
      years: { type: Number, default: 0 },
      kinds: { type: [String], default: [] },
      lowestPrice: { type: Number, default: 0 },
      highestPrice: { type: Number, default: 0 },
      sareeTypes: { type: [String], default: [] },
      monthlyStock: { type: String, default: "" },
      weaverCard: { type: String, default: "" },
      markNumber: { type: String, default: "" },
      link: { type: String, default: "" },
      samplePhotos: { type: [String], default: [] },
      panName: { type: String, default: "" },
      panEnc: { type: String, default: "", select: false },
      panLast4: { type: String, default: "" },
      // Private Cloudinary files; only the admin gets short-lived links.
      panCard: { type: documentSchema, select: false },
      bankProof: { type: documentSchema, select: false },
      submittedAt: Date,
      agreedAt: Date
    },
    checks: { type: [{ type: String, enum: CHECKS }], default: [] },
    pickupAddress: {
      line: { type: String, required: true, trim: true, maxlength: 240 },
      city: { type: String, required: true, trim: true, maxlength: 80 },
      state: { type: String, required: true, trim: true, maxlength: 80 },
      pincode: { type: String, required: true, trim: true, match: /^[1-9]\d{5}$/ }
    },
    // Account numbers are stored encrypted (utils/secretBox.js); only the last
    // four digits are readable without the key.
    bank: {
      accountHolder: { type: String, trim: true, default: "" },
      accountNumberEnc: { type: String, default: "", select: false },
      last4: { type: String, default: "" },
      ifsc: { type: String, trim: true, uppercase: true, default: "" },
      verified: { type: Boolean, default: false },
      updatedAt: { type: Date }
    },
    // Razorpay Route linked account, set by the admin. With it, withdrawals are
    // sent at once to the bank account held there.
    routeAccountId: { type: String, trim: true, default: "" },
    status: { type: String, enum: ["pending", "approved", "rejected", "suspended"], default: "pending", index: true },
    statusNote: { type: String, trim: true, default: "" },
    // Only set when the admin gives this seller their own commission. The rate
    // used is copied onto each order when it is paid, so a later change never
    // alters money already owed.
    commissionBands: { type: [bandSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Vendor", vendorSchema);
module.exports.CHECKS = CHECKS;
