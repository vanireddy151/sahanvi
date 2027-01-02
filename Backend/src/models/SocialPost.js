const mongoose = require("mongoose");

// waiting -> making (Instagram is preparing the file) -> publishing -> done.
// `publishing` is saved before the last step, so a crash there is checked with
// Meta instead of posting twice.
const place = {
  state: { type: String, enum: ["off", "waiting", "making", "publishing", "done", "failed"], default: "off" },
  containerId: { type: String, default: "" },
  startedAt: Date,
  postId: { type: String, default: "" },
  link: { type: String, default: "" },
  error: { type: String, default: "" },
  tries: { type: Number, default: 0 },
  commentError: { type: String, default: "" },
  likes: { type: Number, default: 0 },
  comments: { type: Number, default: 0 }
};

const socialPostSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["photo", "carousel", "reel"], required: true },
    media: [{ _id: false, url: String, width: Number, height: Number }],
    caption: { type: String, default: "" },
    firstComment: { type: String, default: "" },
    sareeCode: { type: String, default: "" },
    state: { type: String, enum: ["draft", "scheduled", "posting", "posted", "partly", "failed"], default: "draft", index: true },
    scheduledAt: { type: Date, default: null },
    postedAt: Date,
    // Only one worker may hold a post at a time.
    busyUntil: { type: Date, default: null },
    instagram: place,
    facebook: place
  },
  { timestamps: true }
);

module.exports = mongoose.model("SocialPost", socialPostSchema);
