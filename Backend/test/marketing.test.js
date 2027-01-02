const test = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");
const AdCampaign = require("../src/models/AdCampaign");
const Inquiry = require("../src/models/Inquiry");
const Lead = require("../src/models/Lead");
const Order = require("../src/models/Order");
const SocialAccount = require("../src/models/SocialAccount");
const SocialPost = require("../src/models/SocialPost");
const posts = require("../src/services/socialPosts");

posts.settings.wait = 1;
const photo = (name = "a", width = 1200, height = 1500) => ({ url: `https://res.cloudinary.com/demo/image/upload/v1/sahanvi/marketing/${name}.jpg`, width, height });
const both = ["instagram", "facebook"];
let app;
let admin;
const call = (method, path, body, who = admin) => app.call(method, `/api/marketing${path}`, { token: who.token, body });
const soon = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();
const due = (id) => SocialPost.updateOne({ _id: id }, { scheduledAt: new Date(Date.now() - 1000) });
const count = (path, method = "POST") => h.meta.calls.filter((item) => item.path === path && item.method === method).length;

async function connect(ads = true) {
  const { data } = await call("POST", "/connect", { ads });
  const state = new URL(data.url).searchParams.get("state");
  return { url: data.url, state, done: await call("POST", "/connect/finish", { code: "abc", state }) };
}

test.before(async () => {
  app = await h.start();
  admin = await h.makeUser("admin");
});
test.after(() => app.stop());
test.beforeEach(async () => {
  Object.assign(h.meta, { calls: [], live: { instagram: [], facebook: [] }, comments: {}, leads: [], container: "FINISHED", answer: null, currency: "INR" });
  await Promise.all([SocialPost, AdCampaign, Lead, Inquiry, SocialAccount].map((model) => model.deleteMany({})));
});

test("only an admin can open marketing or leads", async () => {
  const customer = await h.makeUser();
  for (const path of ["/account", "/posts", "/ads", "/leads"]) assert.equal((await call("GET", path, undefined, customer)).status, 401);
});

test("connecting picks the Page with Instagram, and keeps the keys secret", async () => {
  assert.equal((await call("GET", "/account")).data.connected, false);
  const { url, state, done } = await connect();
  assert.match(url, /facebook\.com\/v27\.0\/dialog\/oauth/);
  assert.match(new URL(url).searchParams.get("redirect_uri"), /\/admin\/connect$/);
  assert.equal(done.status, 200);
  assert.equal(done.data.instagramName, "sahanvibyswapnavani");
  assert.equal(done.data.adsReady, true);
  assert.doesNotMatch(JSON.stringify(done.data), /long-user|page-901|token"/i);
  const saved = await SocialAccount.findOne().select("+userToken +pageToken").lean();
  assert.doesNotMatch(JSON.stringify(saved), /long-user|page-901/);
  // The same sign-in cannot be used again, and a made-up one is refused.
  assert.equal((await call("POST", "/connect/finish", { code: "abc", state })).status, 400);
  assert.equal((await call("POST", "/connect/finish", { code: "abc", state: "" })).status, 400);
});

test("posting permission alone does not ask for ads", async () => {
  const scope = new URL((await call("POST", "/connect", {})).data.url).searchParams.get("scope");
  assert.match(scope, /instagram_content_publish/);
  assert.doesNotMatch(scope, /ads_management/);
});

test("without a connection a post can be a draft but not scheduled", async () => {
  const post = { kind: "photo", media: [photo()], caption: "Hello", places: both };
  assert.equal((await call("POST", "/posts", { ...post, when: soon(60) })).status, 409);
  assert.equal((await call("POST", "/posts", post)).data.state, "draft");
});

test("a scheduled photo waits for its time, then goes to both places once", async () => {
  await connect();
  const { data } = await call("POST", "/posts", { kind: "photo", media: [photo()], caption: "New Gadwal", firstComment: "#gadwal", sareeCode: "SK1", places: both, when: soon(60) });
  await posts.publishDue();
  assert.equal(h.meta.live.instagram.length, 0);
  await due(data._id);
  await Promise.all([posts.publishDue(), posts.publishDue()]);
  await posts.publishDue();
  const done = await SocialPost.findById(data._id);
  assert.equal(done.state, "posted");
  assert.equal(h.meta.live.instagram.length, 1);
  assert.equal(h.meta.live.facebook.length, 1);
  assert.equal(h.meta.live.instagram[0].caption, "New Gadwal");
  assert.match(h.meta.live.facebook[0].message, new RegExp(`/product/SK1\\?from=facebook-${data._id}`));
  assert.match(h.meta.live.instagram[0].made.image_url, /f_jpg/);
  assert.equal(h.meta.calls.filter((item) => item.params.message === "#gadwal").length, 2);
  assert.match(done.facebook.link, /^https:\/\/www\.facebook\.com\//);
});

test("tall photos get an edge instead of being cut, and carousels share one shape", async () => {
  await connect();
  const tall = await call("POST", "/posts", { kind: "photo", media: [photo("tall", 900, 1600)], caption: "t", places: ["instagram"], when: "now" });
  const many = await call("POST", "/posts", { kind: "photo", media: [photo("a"), photo("b", 1000, 1000)], caption: "c", places: both, when: "now" });
  await posts.publishDue();
  while (await SocialPost.exists({ state: { $in: ["scheduled", "posting"] } })) await posts.publishDue();
  assert.equal(tall.status, 201);
  assert.equal(many.data.kind, "carousel");
  const images = h.meta.calls.filter((item) => item.params.image_url).map((item) => item.params.image_url);
  assert.equal(images.length, 3);
  for (const url of images) assert.match(url, /c_pad,w_1080,h_1350/);
  assert.equal(JSON.parse(h.meta.calls.find((item) => item.path === "901/feed" && item.method === "POST").params.attached_media).length, 2);
});

test("when Meta does not answer, the post is looked for before trying again", async () => {
  await connect();
  let cut = 0;
  h.meta.answer = ({ method, path, params }) => {
    if (method === "POST" && path === "901/photos" && !cut) {
      cut += 1;
      h.meta.live.facebook.push({ id: "facebook_1", message: params.caption, created_time: new Date().toISOString() });
      return new Error("timed out");
    }
    if (method === "POST" && path === "801/media_publish" && cut < 2) {
      cut += 1;
      h.meta.live.instagram.push({ id: "instagram_1", caption: "Once", timestamp: new Date().toISOString() });
      h.meta.container = "PUBLISHED";
      return new Error("timed out");
    }
    return null;
  };
  const { data } = await call("POST", "/posts", { kind: "photo", media: [photo()], caption: "Once", places: both, when: soon(1) });
  await due(data._id);
  await posts.publishDue();
  await posts.publishDue();
  await posts.publishDue();
  const post = await SocialPost.findById(data._id);
  assert.equal(post.state, "posted");
  assert.equal(h.meta.live.instagram.length, 1);
  assert.equal(h.meta.live.facebook.length, 1);
  assert.equal(count("801/media_publish"), 1);
  assert.equal(count("901/photos"), 1);
  assert.equal(post.instagram.postId, "instagram_1");
});

test("if only one place fails, a new try goes only there", async () => {
  await connect();
  h.meta.answer = ({ path, method }) => (path === "801/media" && method === "POST" ? { error: { code: 9004, message: "x", error_user_msg: "The photo could not be fetched." } } : null);
  const { data } = await call("POST", "/posts", { kind: "photo", media: [photo()], caption: "Half", places: both, when: soon(1) });
  await due(data._id);
  await posts.publishDue();
  let post = await SocialPost.findById(data._id);
  assert.equal(post.state, "partly");
  assert.equal(post.instagram.error, "The photo could not be fetched.");
  h.meta.answer = null;
  await call("POST", `/posts/${data._id}/retry`);
  for (let i = 0; i < 20 && post.state !== "posted"; i += 1) {
    await posts.publishDue();
    await new Promise((resolve) => setTimeout(resolve, 20));
    post = await SocialPost.findById(data._id);
  }
  assert.equal(post.state, "posted");
  assert.equal(h.meta.live.facebook.length, 1);
  assert.equal(h.meta.live.instagram.length, 1);
});

test("a slow reel is checked again later, and an old missed post is not sent late", async () => {
  await connect();
  h.meta.container = "IN_PROGRESS";
  const video = { url: "https://res.cloudinary.com/demo/video/upload/v1/sahanvi/marketing/v.mp4" };
  const { data: reel } = await call("POST", "/posts", { kind: "reel", media: [video], caption: "Loom", places: ["instagram"], when: soon(1) });
  const { data: missed } = await call("POST", "/posts", { kind: "photo", media: [photo()], caption: "Old", places: both, when: soon(1) });
  await due(reel._id);
  await SocialPost.updateOne({ _id: missed._id }, { scheduledAt: new Date(Date.now() - 86400000) });
  await posts.publishDue();
  assert.equal((await SocialPost.findById(reel._id)).state, "posting");
  const old = await SocialPost.findById(missed._id);
  assert.equal(old.state, "failed");
  assert.match(old.facebook.error, /missed/);
  h.meta.container = "FINISHED";
  await posts.publishDue();
  assert.equal((await SocialPost.findById(reel._id)).state, "posted");
  assert.equal(count("801/media"), 1);
});

test("an ended connection is shown to the admin", async () => {
  await connect();
  h.meta.answer = ({ path }) => (path === "901/photos" ? { error: { code: 190, message: "expired" } } : null);
  const { data } = await call("POST", "/posts", { kind: "photo", media: [photo()], caption: "x", places: ["facebook"], when: soon(1) });
  await due(data._id);
  await posts.publishDue();
  assert.match((await call("GET", "/account")).data.problem, /connect again/i);
});

test("files from other websites, long captions and past times are refused", async () => {
  await connect();
  const post = { kind: "photo", media: [photo()], caption: "x", places: both, when: soon(5) };
  assert.equal((await call("POST", "/posts", { ...post, media: [{ url: "https://evil.example/upload/a.jpg" }] })).status, 400);
  assert.equal((await call("POST", "/posts", { ...post, caption: "x".repeat(2201) })).status, 400);
  assert.equal((await call("POST", "/posts", { ...post, caption: "#a1 ".repeat(31) })).status, 400);
  assert.equal((await call("POST", "/posts", { ...post, when: soon(-10) })).status, 400);
});

const ad = { name: "Bridal week", goal: "visits", imageUrl: photo().url, text: "Handloom bridal sarees", headline: "See the sarees", platforms: both, dailyBudget: 300, days: 5, agreedTotal: 1500, places: [{ key: "1018", type: "region", name: "Telangana" }], women: true, ageMin: 25 };

test("an ad is made switched off with a fixed total, then switched on", async () => {
  await connect();
  const { status, data } = await call("POST", "/ads", ad);
  assert.equal(status, 201);
  assert.equal(data.state, "running");
  const sent = (path) => h.meta.calls.find((item) => item.method === "POST" && item.path === `act_7/${path}`).params;
  for (const path of ["campaigns", "adsets", "ads"]) assert.equal(sent(path).status, "PAUSED");
  assert.equal(sent("adsets").lifetime_budget, "150000");
  assert.equal(sent("adsets").daily_budget, undefined);
  const targeting = JSON.parse(sent("adsets").targeting);
  assert.deepEqual(targeting.geo_locations, { regions: [{ key: "1018" }] });
  assert.equal(targeting.targeting_automation.advantage_audience, 0);
  const story = JSON.parse(sent("adcreatives").object_story_spec);
  assert.match(story.link_data.link, new RegExp(`from=ad-${data._id}`));
  assert.equal(h.meta.calls.at(-1).path, data.campaignId);
  assert.equal(h.meta.calls.at(-1).params.status, "ACTIVE");
  // Pressing the button again does not buy it twice.
  assert.equal((await call("POST", "/ads", ad)).status, 409);

  assert.equal((await call("POST", `/ads/${data._id}/pause`)).data.state, "paused");
  assert.equal((await call("POST", `/ads/${data._id}/resume`)).data.state, "running");
  assert.equal((await call("POST", `/ads/${data._id}/end`)).data.state, "ended");
  assert.equal((await call("POST", `/ads/${data._id}/resume`)).status, 409);
});

test("an ad needs agreement to the exact total, within the limit and in rupees", async () => {
  await connect();
  assert.equal((await call("POST", "/ads", { ...ad, agreedTotal: 1400 })).status, 400);
  assert.equal((await call("POST", "/ads", { ...ad, dailyBudget: 30000, agreedTotal: 150000 })).status, 400);
  assert.equal((await call("POST", "/ads", { ...ad, dailyBudget: 50, agreedTotal: 250 })).status, 400);
  await SocialAccount.updateOne({}, { "adAccounts.0.currency": "USD" });
  assert.equal((await call("POST", "/ads", ad)).status, 409);
  assert.equal(count("act_7/campaigns"), 0);
});

test("an ad that cannot be finished is taken away again", async () => {
  await connect();
  h.meta.answer = ({ path }) => (path === "act_7/adcreatives" ? { error: { code: 100, message: "bad" } } : null);
  assert.equal((await call("POST", "/ads", ad)).status, 502);
  const made = await AdCampaign.findOne();
  assert.equal(made.state, "failed");
  assert.equal(count(made.campaignId, "DELETE"), 1);
  assert.ok(!h.meta.calls.some((item) => item.params.status === "ACTIVE"));
});

test("leads come from messages, unfinished payments, comments and ad forms", async () => {
  await connect();
  const made = (await call("POST", "/ads", { ...ad, goal: "leads" })).data;
  const { data: post } = await call("POST", "/posts", { kind: "photo", media: [photo()], caption: "Ask us", places: both, when: soon(1) });
  await due(post._id);
  await posts.publishDue();

  await app.call("POST", "/api/inquiries", { body: { name: "Meena", email: "m@example.com", phone: "9000000001", subject: "Saree", message: "Is it ready?", cameFrom: `facebook-${post._id}` } });
  const saree = await h.makeOwnSaree();
  const customer = await h.makeUser();
  await app.call("POST", "/api/payments/checkout", { token: customer.token, body: { delivery: h.delivery, items: [{ code: saree.code, quantity: 1 }], cameFrom: "<script>" } });
  await Order.updateMany({ paymentStatus: "awaiting_payment" }, { holdExpiresAt: new Date(0) });
  h.meta.comments.instagram_1 = [
    { id: "c1", text: "Price please? 9876512345", username: "asha", timestamp: new Date().toISOString() },
    { id: "c2", text: "So beautiful!", username: "ravi", timestamp: new Date().toISOString() },
    { id: "c3", text: "Price is in the link", username: "sahanvibyswapnavani", timestamp: new Date().toISOString() }
  ];
  h.meta.leads = [{ id: "L1", created_time: new Date().toISOString(), ad_id: made.adId, field_data: [{ name: "full_name", values: ["Lata"] }, { name: "phone_number", values: ["+919000000002"] }, { name: "looking_for", values: ["Kanjivaram"] }] }];
  await call("POST", "/refresh");
  await call("POST", "/refresh");

  const { data: leads } = await call("GET", "/leads");
  assert.deepEqual(leads.map((lead) => lead.source).sort(), ["ad_form", "checkout", "instagram", "message"]);
  const by = (source) => leads.find((lead) => lead.source === source);
  assert.equal(by("instagram").phone, "9876512345");
  assert.equal(by("message").cameFrom, `facebook-${post._id}`);
  assert.equal(by("checkout").cameFrom, "");
  assert.equal(by("ad_form").cameFrom, `ad-${made._id}`);

  // The admin's own notes stay when the list is refreshed.
  await call("PATCH", `/leads/${by("message")._id}`, { status: "contacted", note: "Call Friday" });
  await h.buy(app.call, customer, [(await h.makeOwnSaree()).code]);
  const again = (await call("GET", "/leads")).data;
  assert.equal(again.find((lead) => lead.source === "message").note, "Call Friday");
  assert.equal(again.find((lead) => lead.source === "checkout").status, "bought");
  const ads = (await call("GET", "/ads")).data;
  assert.equal(ads[0].spend, 123.45);
  assert.match(ads[0].review, /checking/);
});

test("disconnecting turns waiting posts into drafts", async () => {
  await connect();
  const { data } = await call("POST", "/posts", { kind: "photo", media: [photo()], caption: "x", places: both, when: soon(60) });
  await call("DELETE", "/account");
  assert.equal((await SocialPost.findById(data._id)).state, "draft");
  assert.equal((await call("GET", "/account")).data.connected, false);
});

test("the admin sees which settings are missing, but never what they hold", async () => {
  const before = { ...process.env };
  process.env.META_APP_ID = "";
  process.env.META_APP_SECRET = "not-a-secret";
  const { data } = await call("GET", "/account");
  Object.assign(process.env, before);
  assert.equal(data.appReady, false);
  assert.deepEqual(data.keys, { META_APP_ID: "missing", META_APP_SECRET: "wrong", BANK_DATA_KEY: "ok" });
  assert.doesNotMatch(JSON.stringify(data), /not-a-secret|test-bank-key/);
});
