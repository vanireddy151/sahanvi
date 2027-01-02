const mongoose = require("mongoose");

const adCampaignSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    goal: { type: String, enum: ["visits", "leads"], required: true },
    imageUrl: { type: String, required: true },
    text: { type: String, required: true },
    headline: { type: String, required: true },
    sareeCode: { type: String, default: "" },
    platforms: [String],
    // Whole rupees. `total` is given to Meta as a lifetime budget, which it
    // does not go over.
    dailyBudget: { type: Number, required: true },
    days: { type: Number, required: true },
    total: { type: Number, required: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    places: [{ _id: false, key: String, name: String, type: { type: String } }],
    women: { type: Boolean, default: true },
    ageMin: { type: Number, default: 25 },
    state: { type: String, enum: ["making", "running", "paused", "ended", "failed"], default: "making" },
    error: { type: String, default: "" },
    campaignId: { type: String, default: "" },
    adSetId: { type: String, default: "" },
    adId: { type: String, default: "" },
    review: { type: String, default: "" },
    spend: { type: Number, default: 0 },
    reach: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    checkedAt: Date
  },
  { timestamps: true }
);

module.exports = mongoose.model("AdCampaign", adCampaignSchema);
