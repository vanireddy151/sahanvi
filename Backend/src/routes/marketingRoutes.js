const express = require("express");
const AdCampaign = require("../models/AdCampaign");
const { requireAdmin } = require("../middleware/auth");
const uploadMemory = require("../middleware/uploadMemory");
const ads = require("../services/ads");
const files = require("../services/marketingFiles");
const leads = require("../services/leads");
const meta = require("../services/meta");
const posts = require("../services/socialPosts");
const { handle } = require("../utils/http");

const router = express.Router();

router.use(requireAdmin);
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.get("/account", handle(async (req, res) => res.json({ ...(await meta.status()), mostForOneAd: ads.MOST_TOTAL() })));
router.post("/connect", handle(async (req, res) => res.json(await meta.startConnect({ ads: req.body.ads }))));
router.post("/connect/finish", handle(async (req, res) => res.json(await meta.finishConnect(req.body))));
router.patch("/account", handle(async (req, res) => res.json(await meta.choose(req.body))));
router.delete("/account", handle(async (req, res) => {
  await posts.holdAll();
  await meta.disconnect();
  res.json({ message: "Disconnected. Waiting posts are now drafts." });
}));

router.post("/photos", uploadMemory.single("photo"), handle(async (req, res) => res.status(201).json(await files.savePhoto(req.file))));
router.post("/video", handle(async (req, res) => res.json(files.videoPermit())));

router.get("/posts", handle(async (req, res) => res.json(await posts.listPosts())));
router.post("/posts", handle(async (req, res) => res.status(201).json(await send(posts.savePost(null, req.body), req.body.when))));
router.put("/posts/:id", handle(async (req, res) => res.json(await send(posts.savePost(req.params.id, req.body), req.body.when))));
router.post("/posts/:id/retry", handle(async (req, res) => res.json(await send(posts.retryPost(req.params.id), "now"))));
router.delete("/posts/:id", handle(async (req, res) => {
  await posts.removePost(req.params.id);
  res.json({ message: "Removed from the planner." });
}));

// "Post now" starts at once instead of waiting for the next minute.
async function send(saving, when) {
  const post = await saving;
  if (when === "now") posts.publishDue().catch((error) => console.error("Posting:", error.message));
  return post;
}

router.get("/ads", handle(async (req, res) => res.json(await AdCampaign.find().sort({ createdAt: -1 }).limit(200).lean())));
router.post("/ads", handle(async (req, res) => res.status(201).json(await ads.createAd(req.body))));
router.post("/ads/:id/:action", handle(async (req, res) => res.json(await ads.setAd(req.params.id, req.params.action))));
router.get("/places", handle(async (req, res) => res.json(await ads.findPlaces(req.query.q))));

router.get("/leads", handle(async (req, res) => {
  await leads.syncShop();
  res.json(await leads.listLeads());
}));
router.post("/leads", handle(async (req, res) => res.status(201).json(await leads.addLead(req.body))));
router.patch("/leads/:id", handle(async (req, res) => res.json(await leads.changeLead(req.params.id, req.body))));

// Fresh likes, comments, ad figures and leads, when the admin asks.
router.post("/refresh", handle(async (req, res) => {
  await refresh();
  res.json({ message: "Up to date." });
}));

async function refresh() {
  if (!(await meta.isConnected())) return;
  for (const job of [posts.refreshPosts, ads.refreshAds, leads.syncMeta]) await job().catch((error) => console.error("Marketing:", error.message));
}

module.exports = { router, refresh };
