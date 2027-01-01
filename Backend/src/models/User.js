const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      trim: true,
      default: ""
    },
    passwordHash: {
      type: String,
      required: true
    },
    passwordSalt: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ["customer", "vendor", "admin"],
      default: "customer"
    },
    // Raised to end every open session, for example after a password reset.
    tokenVersion: { type: Number, default: 0 },
    // Set when the account was made automatically by a guest order.
    createdByOrder: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },
    emailVerified: { type: Boolean, default: true },
    verificationToken: { type: String },
    verificationExpires: { type: Date }
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
