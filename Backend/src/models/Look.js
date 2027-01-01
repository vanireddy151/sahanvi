const mongoose = require("mongoose");

// One picture of a customer in a saree, in their private library. MongoDB
// deletes it by itself once `expiresAt` passes. The photo they sent is never saved.
const lookSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    pack: { type: mongoose.Schema.Types.ObjectId, ref: "TryOn", required: true },
    sareeCode: { type: String, required: true },
    sareeName: { type: String, default: "" },
    state: { type: String, enum: ["making", "ready", "failed"], default: "making" },
    image: { type: String, default: "", select: false },
    error: { type: String, default: "" },
    // When the customer said the photo is their own and they are 18 or older.
    agreedAt: { type: Date, required: true },
    expiresAt: { type: Date, default: null }
  },
  { timestamps: true }
);
lookSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("Look", lookSchema);
