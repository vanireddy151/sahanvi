const mongoose = require("mongoose");

// The shop's own Instagram and Facebook. There is only ever one of these.
const socialAccountSchema = new mongoose.Schema(
  {
    key: { type: String, default: "main", unique: true },
    // Encrypted, and never sent to the browser.
    userToken: { type: String, default: "", select: false },
    pageToken: { type: String, default: "", select: false },
    // Proves that a sign-in coming back from Facebook was started here.
    connectState: { type: String, default: "", select: false },
    connectUntil: { type: Date, default: null, select: false },
    connectAds: { type: Boolean, default: false, select: false },
    permissions: [String],
    pages: [{ _id: false, id: String, name: String, instagramId: String, instagramName: String }],
    pageId: { type: String, default: "" },
    pageName: { type: String, default: "" },
    instagramId: { type: String, default: "" },
    instagramName: { type: String, default: "" },
    adAccounts: [{ _id: false, id: String, name: String, currency: String }],
    adAccountId: { type: String, default: "" },
    leadFormId: { type: String, default: "" },
    connectedAt: Date,
    // Facebook ends this sign-in after about 60 days. Page posting goes on.
    userTokenUntil: Date,
    problem: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("SocialAccount", socialAccountSchema);
