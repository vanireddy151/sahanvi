const AdCampaign = require("../models/AdCampaign");
const SocialAccount = require("../models/SocialAccount");
const { fail, text } = require("../utils/http");
const { frontendUrl } = require("../utils/email");
const meta = require("./meta");
const { forAd, isOurFile, shopLink } = require("./marketingFiles");

const DAY_MS = 86400000;
// Guards against a slip of the finger, such as one zero too many.
const MOST_TOTAL = () => Number(process.env.ADS_MAX_TOTAL) || 25000;
const paise = (rupees) => Math.round(rupees * 100);

function readAd(body) {
  const name = text(body.name, 80);
  const goal = text(body.goal, 20);
  const dailyBudget = Number(body.dailyBudget);
  const days = Number(body.days);
  const ageMin = Number(body.ageMin) || 25;
  const platforms = ["instagram", "facebook"].filter((place) => body.platforms?.includes(place));
  const imageUrl = text(body.imageUrl, 600);
  const words = { text: text(body.text, 1000), headline: text(body.headline, 60) };
  if (!name) fail(400, "Please give this ad a name.");
  if (!["visits", "leads"].includes(goal)) fail(400, "Please choose what the ad is for.");
  if (!isOurFile(imageUrl)) fail(400, "Please add a photo.");
  if (!words.text || !words.headline) fail(400, "Please write the ad text and the headline.");
  if (!platforms.length) fail(400, "Please choose Instagram, Facebook or both.");
  if (!Number.isInteger(dailyBudget) || dailyBudget < 100) fail(400, "The budget must be at least ₹100 a day, in whole rupees.");
  if (!Number.isInteger(days) || days < 2 || days > 60) fail(400, "Please choose between 2 and 60 days.");
  if (ageMin < 18 || ageMin > 64) fail(400, "The youngest age must be between 18 and 64.");
  const total = dailyBudget * days;
  if (total > MOST_TOTAL()) fail(400, `This would cost up to ₹${total.toLocaleString("en-IN")}. One ad may cost at most ₹${MOST_TOTAL().toLocaleString("en-IN")}.`);
  // The admin agreed to this exact amount, as shown on their screen.
  if (Number(body.agreedTotal) !== total) fail(400, `Please tick that you agree to spend up to ₹${total.toLocaleString("en-IN")}.`);

  const wanted = body.startAt ? new Date(body.startAt) : new Date();
  if (Number.isNaN(wanted.getTime())) fail(400, "Please choose the start date.");
  if (wanted > Date.now() + 180 * DAY_MS) fail(400, "Please choose a start date within 6 months.");
  const startAt = new Date(Math.max(wanted.getTime(), Date.now() + 5 * 60 * 1000));
  const places = (Array.isArray(body.places) ? body.places : []).slice(0, 20)
    .map((place) => ({ key: text(place?.key, 20), name: text(place?.name, 80), type: text(place?.type, 10) }))
    .filter((place) => /^\d+$/.test(place.key) && ["region", "city"].includes(place.type));
  return { name, goal, ...words, imageUrl, sareeCode: text(body.sareeCode, 40).toUpperCase(), platforms, dailyBudget, days, total, startAt, endAt: new Date(startAt.getTime() + days * DAY_MS), places, women: body.women !== false, ageMin };
}

function targetingFor(ad) {
  const keys = (type) => ad.places.filter((place) => place.type === type).map(({ key }) => ({ key }));
  const [regions, cities] = [keys("region"), keys("city")];
  return {
    geo_locations: ad.places.length ? { ...(regions.length ? { regions } : {}), ...(cities.length ? { cities } : {}) } : { countries: ["IN"] },
    age_min: ad.ageMin,
    age_max: 65,
    ...(ad.women ? { genders: [2] } : {}),
    publisher_platforms: [...ad.platforms],
    // 0 keeps the ad to the people chosen here.
    targeting_automation: { advantage_audience: 0 }
  };
}

// The short form that opens inside Instagram or Facebook. Made once, used again.
async function leadForm(account) {
  if (account.leadFormId) return account.leadFormId;
  const { id } = await meta.graph(`${account.pageId}/leadgen_forms`, {
    method: "POST",
    token: account.page,
    params: {
      name: `Sahanvi saree enquiry ${Date.now()}`,
      questions: [{ type: "FULL_NAME" }, { type: "PHONE" }, { type: "CUSTOM", key: "looking_for", label: "Which saree are you looking for?" }],
      privacy_policy: { url: `${frontendUrl()}/privacy-policy`, link_text: "How Sahanvi uses your details" },
      follow_up_action_url: `${frontendUrl()}/new-arrivals`
    }
  });
  await SocialAccount.updateOne({ key: "main" }, { leadFormId: id });
  return id;
}

async function adAccount() {
  const account = await meta.connected();
  if (!account.adAccountId) fail(409, "Please turn on ads first.");
  const chosen = account.adAccounts.find((item) => item.id === account.adAccountId);
  // Budgets are sent in paise, so any other currency would spend the wrong amount.
  if (chosen?.currency !== "INR") fail(409, "This ad account does not use rupees. Please choose one that does.");
  return account;
}

// Everything is made switched off. It is switched on only once all of it exists.
async function createAd(body) {
  const fields = readAd(body);
  const account = await adAccount();
  // A second press of the button must not buy the same ad twice.
  if (await AdCampaign.exists({ name: fields.name, state: { $in: ["making", "running"] }, createdAt: { $gt: new Date(Date.now() - 5 * 60 * 1000) } })) fail(409, "This ad was just started. Please see it in the list.");
  const ad = await AdCampaign.create(fields);
  const send = (path, params) => meta.graph(path, { method: "POST", token: account.user, params });
  try {
    const photo = await fetch(forAd(ad.imageUrl), { signal: AbortSignal.timeout(20000) });
    if (!photo.ok) throw new Error("The photo could not be opened. Please upload it again.");
    const images = (await send(`${account.adAccountId}/adimages`, { bytes: Buffer.from(await photo.arrayBuffer()).toString("base64") })).images;
    const formId = ad.goal === "leads" ? await leadForm(account) : "";

    ad.campaignId = (await send(`${account.adAccountId}/campaigns`, { name: ad.name, objective: formId ? "OUTCOME_LEADS" : "OUTCOME_TRAFFIC", buying_type: "AUCTION", special_ad_categories: [], is_adset_budget_sharing_enabled: false, status: "PAUSED" })).id;
    await ad.save();
    ad.adSetId = (await send(`${account.adAccountId}/adsets`, {
      name: ad.name,
      campaign_id: ad.campaignId,
      lifetime_budget: paise(ad.total),
      start_time: ad.startAt.toISOString(),
      end_time: ad.endAt.toISOString(),
      billing_event: "IMPRESSIONS",
      bid_strategy: "LOWEST_COST_WITHOUT_CAP",
      optimization_goal: formId ? "LEAD_GENERATION" : "LINK_CLICKS",
      destination_type: formId ? "ON_AD" : "WEBSITE",
      promoted_object: formId ? { page_id: account.pageId } : undefined,
      targeting: targetingFor(ad),
      status: "PAUSED"
    })).id;
    const link = formId ? "http://fb.me/" : shopLink(ad.sareeCode, "ad", ad._id);
    const creative = await send(`${account.adAccountId}/adcreatives`, {
      name: ad.name,
      object_story_spec: {
        page_id: account.pageId,
        ...(account.instagramId ? { instagram_user_id: account.instagramId } : {}),
        link_data: { link, message: ad.text, name: ad.headline, image_hash: Object.values(images)[0].hash, call_to_action: formId ? { type: "SIGN_UP", value: { lead_gen_form_id: formId } } : { type: "SHOP_NOW", value: { link } } }
      }
    });
    ad.adId = (await send(`${account.adAccountId}/ads`, { name: ad.name, adset_id: ad.adSetId, creative: { creative_id: creative.id }, status: "PAUSED" })).id;
    await ad.save();
    // The campaign is last, and nothing can spend before it is on.
    for (const id of [ad.adId, ad.adSetId, ad.campaignId]) await send(id, { status: "ACTIVE" });
    ad.state = "running";
  } catch (error) {
    ad.state = "failed";
    ad.error = text(error.message, 400);
    if (ad.campaignId) {
      // Also removes the ad inside it. If Meta does not confirm, say so.
      const gone = await meta.graph(ad.campaignId, { method: "DELETE", token: account.user }).then(() => true, () => false);
      if (!gone) ad.error += " Please also check Meta Ads Manager and delete this ad there.";
    }
  }
  await ad.save();
  if (ad.state === "failed") fail(502, `The ad was not started. ${ad.error}`);
  return ad;
}

async function setAd(id, action) {
  const ad = await AdCampaign.findById(id);
  if (!ad) fail(404, "We could not find this ad.");
  const steps = { pause: ["running", "PAUSED", "paused"], resume: ["paused", "ACTIVE", "running"], end: [["running", "paused"], "PAUSED", "ended"] };
  const [from, sent, state] = steps[action] || fail(400, "Please choose pause, resume or end.");
  if (![].concat(from).includes(ad.state)) fail(409, "This ad has already changed. Please refresh the page.");
  if (action === "resume" && ad.endAt < new Date()) fail(409, "This ad's dates are over. Please make a new one.");
  const account = await meta.connected();
  await meta.graph(ad.campaignId, { method: "POST", token: account.user, params: { status: sent } });
  ad.state = state;
  await ad.save();
  return ad;
}

const reviews = { PENDING_REVIEW: "Meta is checking this ad. This usually takes up to a day.", IN_PROCESS: "Meta is preparing this ad.", DISAPPROVED: "Meta did not allow this ad. Open Meta Ads Manager to see why.", WITH_ISSUES: "This ad has a problem. Open Meta Ads Manager to see it.", PENDING_BILLING_INFO: "Add a way to pay in Meta Ads Manager. The ad cannot run without it." };

async function refreshAds() {
  // The server stopped halfway through making one.
  await AdCampaign.updateMany({ state: "making", createdAt: { $lt: new Date(Date.now() - 10 * 60 * 1000) } }, { state: "failed", error: "This ad was not finished. Please check Meta Ads Manager and delete it there if you see it." });
  const account = await meta.connected();
  const ads = await AdCampaign.find({ adId: { $gt: "" }, $or: [{ state: { $in: ["running", "paused"] } }, { endAt: { $gt: new Date(Date.now() - 3 * DAY_MS) } }] }).limit(50);
  for (const ad of ads) {
    try {
      const { effective_status: now } = await meta.graph(ad.adId, { token: account.user, params: { fields: "effective_status" } });
      const [seen] = (await meta.graph(`${ad.adId}/insights`, { token: account.user, params: { fields: "spend,reach,clicks", date_preset: "maximum" } })).data || [];
      ad.review = reviews[now] || "";
      if (seen) Object.assign(ad, { spend: Number(seen.spend) || 0, reach: Number(seen.reach) || 0, clicks: Number(seen.clicks) || 0 });
      ad.checkedAt = new Date();
    } catch (error) {
      console.error("Ad figures:", error.message);
    }
    if (ad.endAt < new Date() && ["running", "paused"].includes(ad.state)) ad.state = "ended";
    await ad.save();
  }
}

async function findPlaces(query) {
  const q = text(query, 60);
  if (q.length < 2) return [];
  const account = await adAccount();
  const { data } = await meta.graph("search", { token: account.user, params: { type: "adgeolocation", location_types: ["region", "city"], country_code: "IN", q, limit: 8 } });
  return (data || []).filter((place) => ["region", "city"].includes(place.type)).map((place) => ({ key: String(place.key), type: place.type, name: [place.name, place.type === "city" ? place.region : ""].filter(Boolean).join(", ") }));
}

module.exports = { createAd, setAd, refreshAds, findPlaces, MOST_TOTAL };
