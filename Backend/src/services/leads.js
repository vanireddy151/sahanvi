const AdCampaign = require("../models/AdCampaign");
const Inquiry = require("../models/Inquiry");
const Lead = require("../models/Lead");
const Look = require("../models/Look");
const Order = require("../models/Order");
const SocialPost = require("../models/SocialPost");
const { fail, text } = require("../utils/http");
const meta = require("./meta");

const SINCE = () => new Date(Date.now() - 90 * 86400000);
const STATUSES = ["new", "contacted", "interested", "bought", "not_interested"];
// Words in comments that mean someone wants to buy, in English, Hindi and Telugu.
const WANTS = /\b(price|cost|rate|how much|buy|purchase|order|available|availability|stock|book|interested|need this|want this|i want|details|dm|pp|ship|shipping|deliver|delivery|cod|whats ?app|number|contact|kitna|kitne|kimat|entha|enta|dhara|kavali|kavaali)\b|धर|कीमत|कितन|ధర|ఎంత|కావాలి|₹|\b[6-9]\d{9}\b/i;
const wants = (words) => WANTS.test(words || "");
const phoneIn = (words) => (words || "").match(/(?<!\d)[6-9]\d{9}(?!\d)/)?.[0] || "";

// Only adds what is not there yet, so an admin's status and notes are kept.
async function add(leads) {
  if (!leads.length) return;
  await Lead.bulkWrite(leads.map(({ key, ...lead }) => ({ updateOne: { filter: { key }, update: { $setOnInsert: { status: "new", ...lead } }, upsert: true } })), { ordered: false });
}

// From our own website: messages, unfinished checkouts and the Trial Room.
async function syncShop() {
  const since = SINCE();
  const [messages, orders, looks] = await Promise.all([
    Inquiry.find({ createdAt: { $gt: since } }).lean(),
    Order.find({ createdAt: { $gt: since }, $or: [{ paymentStatus: "expired" }, { paymentStatus: "awaiting_payment", holdExpiresAt: { $lt: new Date() } }] }).lean(),
    Look.find({ createdAt: { $gt: since }, state: "ready" }).select("user sareeCode sareeName createdAt").populate("user", "name email phone role").lean()
  ]);

  await add(messages.map((item) => ({ key: `message:${item._id}`, source: "message", at: item.createdAt, name: item.name, phone: item.phone, email: item.email, text: `${item.subject}\n${item.message}`, cameFrom: item.cameFrom || "" })));

  // Several tries by one person are one lead: the latest.
  const unfinished = new Map(orders.sort((a, b) => a.createdAt - b.createdAt).map((order) => [`${order.customerPhone}|${order.items.map((item) => item.code).sort()}`, order]));
  await add([...unfinished].map(([who, order]) => ({ key: `checkout:${who}`, source: "checkout", at: order.createdAt, name: order.customerName, phone: order.customerPhone, email: order.customerEmail, text: "Started to pay but did not finish.", sarees: order.items.map(({ code, name }) => ({ code, name })), value: order.total || order.subtotal, cameFrom: order.cameFrom || "" })));

  const triers = new Map();
  for (const look of looks) {
    if (!look.user || look.user.role === "admin") continue;
    const key = `trial:${look.user._id}`;
    const lead = triers.get(key) || { key, source: "trial", at: look.createdAt, name: look.user.name, phone: look.user.phone || "", email: look.user.email, text: "Tried sarees in the Trial Room.", sarees: [] };
    if (!lead.sarees.some((saree) => saree.code === look.sareeCode)) lead.sarees.push({ code: look.sareeCode, name: look.sareeName });
    triers.set(key, lead);
  }
  await add([...triers.values()]);
  for (const { key, sarees } of triers.values()) await Lead.updateOne({ key }, { $addToSet: { sarees: { $each: sarees } } });

  await markBought(since);
}

// A lead who then pays is marked as bought by itself.
async function markBought(since) {
  const [open, paid] = await Promise.all([
    Lead.find({ status: { $ne: "bought" }, source: { $in: ["message", "checkout", "trial", "ad_form", "manual"] } }).select("phone email at").lean(),
    Order.find({ paymentStatus: "paid", createdAt: { $gt: since } }).select("customerPhone customerEmail createdAt").lean()
  ]);
  const digits = (phone) => (phone || "").replace(/\D/g, "").slice(-10);
  const bought = open.filter((lead) => paid.some((order) => order.createdAt >= lead.at && ((digits(lead.phone).length === 10 && digits(lead.phone) === digits(order.customerPhone)) || (lead.email && lead.email.toLowerCase() === order.customerEmail))));
  if (bought.length) await Lead.updateMany({ _id: { $in: bought.map((lead) => lead._id) } }, { status: "bought" });
}

// Comments on our posts that ask about buying.
async function syncComments() {
  const account = await meta.connected();
  const posts = await SocialPost.find({ state: { $in: ["posted", "partly"] }, postedAt: { $gt: new Date(Date.now() - 30 * 86400000) } }).sort({ postedAt: -1 }).limit(40).lean();
  for (const post of posts) {
    const saree = post.sareeCode ? [{ code: post.sareeCode, name: "" }] : [];
    for (const place of ["instagram", "facebook"]) {
      const { postId, link } = post[place];
      if (!postId) continue;
      const fields = place === "instagram" ? "id,text,username,timestamp" : "id,message,from,created_time";
      const found = await meta.graph(`${postId}/comments`, { token: account.page, params: { fields, limit: 50, ...(place === "facebook" ? { order: "reverse_chronological" } : {}) } }).catch(() => ({ data: [] }));
      await add((found.data || [])
        .map((item) => ({ id: item.id, name: item.username ? `@${item.username}` : item.from?.name || "", own: item.username ? item.username === account.instagramName : item.from?.id === account.pageId, words: text(item.text || item.message, 1000), at: new Date(item.timestamp || item.created_time) }))
        .filter((item) => !item.own && wants(item.words))
        .map((item) => ({ key: `comment:${item.id}`, source: place, at: item.at, name: item.name || "Someone", phone: phoneIn(item.words), text: item.words, sarees: saree, link })));
    }
  }
}

// People who filled in the form on an ad.
async function syncForms() {
  const account = await meta.connected();
  if (!account.leadFormId) return;
  const ads = await AdCampaign.find({ goal: "leads" }).select("adId name sareeCode").lean();
  let after;
  for (let page = 0; page < 10; page += 1) {
    const found = await meta.graph(`${account.leadFormId}/leads`, { token: account.page, params: { fields: "id,created_time,ad_id,field_data", limit: 100, after } });
    await add((found.data || []).map((item) => {
      const answer = (...names) => text(item.field_data?.find((field) => names.includes(field.name))?.values?.[0], 300);
      const ad = ads.find((one) => one.adId === item.ad_id);
      return { key: `form:${item.id}`, source: "ad_form", at: new Date(item.created_time), name: answer("full_name"), phone: answer("phone_number", "phone"), email: answer("email"), text: answer("looking_for"), sarees: ad?.sareeCode ? [{ code: ad.sareeCode, name: "" }] : [], cameFrom: ad ? `ad-${ad._id}` : "" };
    }));
    after = found.paging?.next ? found.paging.cursors?.after : null;
    if (!after) return;
  }
}

async function syncMeta() {
  if (!(await meta.isConnected())) return;
  for (const job of [syncComments, syncForms]) await job().catch((error) => console.error("Leads:", error.message));
}

const listLeads = () => Lead.find().sort({ at: -1 }).limit(1000).lean();

async function changeLead(id, body) {
  const change = {};
  if (body.status !== undefined) change.status = STATUSES.includes(body.status) ? body.status : fail(400, "Please choose a status.");
  if (body.note !== undefined) change.note = text(body.note, 2000);
  if (body.followUp !== undefined) {
    const date = body.followUp ? new Date(body.followUp) : null;
    if (date && Number.isNaN(date.getTime())) fail(400, "Please choose the date.");
    change.followUp = date;
  }
  return (await Lead.findByIdAndUpdate(id, change, { returnDocument: "after" })) || fail(404, "We could not find this person.");
}

async function addLead(body) {
  const lead = { name: text(body.name, 120), phone: text(body.phone, 30), text: text(body.text, 1000) };
  if (!lead.name || !lead.phone) fail(400, "Please enter a name and phone number.");
  return Lead.create({ key: `manual:${Date.now()}:${lead.phone}`, source: "manual", at: new Date(), ...lead });
}

module.exports = { wants, syncShop, syncMeta, listLeads, changeLead, addLead };
