// Every test file gets its own throwaway database. Nothing here reads .env,
// so tests can never reach real data, real payments or real email.
const crypto = require("crypto");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server-core");

Object.assign(process.env, {
  AUTH_SECRET: "test-auth-secret",
  BANK_DATA_KEY: "test-bank-key-that-is-long-enough-32",
  RAZORPAY_KEY_ID: "rzp_test",
  RAZORPAY_KEY_SECRET: "rzp-secret",
  RAZORPAY_WEBHOOK_SECRET: "hook-secret",
  RESEND_API_KEY: "",
  RETURN_WINDOW_HOURS: "24",
  META_APP_ID: "meta-app",
  META_APP_SECRET: "meta-secret"
});

const { Writable } = require("stream");
const cloudinary = require("../src/utils/cloudinary");
const User = require("../src/models/User");
const Saree = require("../src/models/Saree");
const { hashPassword } = require("../src/utils/password");
const { signToken } = require("../src/utils/token");

// Stand-in for Cloudinary. The demo replaces `photo` with a real picture.
const uploads = { photo: "https://example.com/a.jpg", count: 0 };
cloudinary.uploader.upload_stream = (options, done) =>
  new Writable({
    write: (chunk, encoding, next) => next(),
    final: (next) => {
      const id = `${options.folder}/file${(uploads.count += 1)}`;
      done(null, { public_id: id, format: "jpg", width: 1200, height: 1600, secure_url: `${uploads.photo}?${id}` });
      next();
    }
  });
cloudinary.config({ cloud_name: "demo", api_key: "key", api_secret: "secret" });
// Every video "arrives" except one with "missing" in its name.
cloudinary.api.resource = async (id) => {
  if (id.includes("missing")) throw new Error("not found");
  return { public_id: id, format: "mp4" };
};
cloudinary.utils.private_download_url = (id) => `${uploads.photo}?private=${id}`;

const realFetch = globalThis.fetch;
const razorpayOrders = [];
// Tests change `mode` to act out Razorpay refusing, or timing out after paying.
const route = { transfers: [], refunds: [], mode: "processed" };
// Stand-in for Google, which makes the try-on pictures by handing the customer's
// own photo back. `next` is its next answer; `down` makes saree photos fail.
const google = { jobs: [], next: "completed", down: false };
function fakeGoogle(options) {
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const body = JSON.parse(options.body);
  google.jobs.push(body);
  if (google.next === "never") return new Promise(() => {});
  if (google.next === "timeout") throw new Error("timed out");
  if (google.next === "empty") return reply({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: "Sorry" }] }] });
  if (google.next !== "completed") return reply({ error: { code: google.next, message: "no" } }, 400);
  return reply({ status: "completed", steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "image", mime_type: "image/jpeg", data: body.input[1].data }] }] });
}

// Stand-in for Instagram and Facebook. `answer` lets a test reply to one call
// itself: return a body, an Error to throw, or nothing for the normal reply.
const meta = { calls: [], live: { instagram: [], facebook: [] }, comments: {}, leads: [], container: "FINISHED", answer: null, currency: "INR" };
function fakeMeta(url, options = {}) {
  const { pathname, searchParams } = new URL(url);
  const path = pathname.replace(/^\/v[\d.]+\//, "");
  const method = options.method || "GET";
  const params = Object.fromEntries(method === "GET" ? searchParams : options.body);
  const call = { method, path, params };
  meta.calls.push(call);
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const make = (kind) => reply({ id: `${kind}_${meta.calls.length}` });
  const own = meta.answer?.(call);
  if (own instanceof Error) throw own;
  if (own) return reply(own, own.error ? 400 : 200);
  const last = path.split("/").at(-1);
  if (path === "oauth/access_token") return reply({ access_token: params.grant_type ? "long-user" : "short-user", expires_in: 5183944 });
  if (path === "me/permissions") return reply({ data: ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "pages_manage_engagement", "pages_read_user_content", "instagram_basic", "instagram_content_publish", "instagram_manage_comments", "ads_management", "ads_read", "leads_retrieval", "pages_manage_ads"].map((permission) => ({ permission, status: "granted" })) });
  if (path === "me/accounts") return reply({ data: [{ id: "900", name: "Other Page", access_token: "page-900" }, { id: "901", name: "Sahanvi by Swapnavani", access_token: "page-901", instagram_business_account: { id: "801", username: "sahanvibyswapnavani" } }] });
  if (path === "me/adaccounts") return reply({ data: [{ id: "act_7", name: "Sahanvi Ads", currency: meta.currency }] });
  if (path === "search") return reply({ data: [{ key: "1018", type: "region", name: "Telangana" }, { key: "1030", type: "city", name: "Hyderabad", region: "Telangana" }] });
  if (path === "801/media" && method === "POST") return make("box");
  if (path.startsWith("box_")) return reply({ status_code: meta.container });
  const publish = (place, item) => {
    const id = `${place}_${meta.live[place].length + 1}`;
    meta.live[place].push({ id, ...item, timestamp: new Date().toISOString(), created_time: new Date().toISOString() });
    return reply({ id });
  };
  if (path === "801/media_publish") {
    const made = meta.calls.find((item, index) => item.path === "801/media" && `box_${index + 1}` === params.creation_id);
    return publish("instagram", { caption: made?.params.caption || "", made: made?.params });
  }
  if (path === "801/media") return reply({ data: meta.live.instagram });
  if (path === "901/photos") return params.published === "false" ? make("pic") : publish("facebook", { message: params.caption });
  if (path === "901/feed" && method === "POST") return publish("facebook", { message: params.message });
  if (path === "901/videos" && method === "POST") return publish("facebook", { description: params.description });
  if (path === "901/feed" || path === "901/videos") return reply({ data: meta.live.facebook });
  if (last === "comments") return method === "POST" ? make("note") : reply({ data: meta.comments[path.split("/")[0]] || [] });
  if (last === "adimages") return reply({ images: { bytes: { hash: "img-hash" } } });
  if (last === "leads") return reply({ data: meta.leads });
  if (last === "insights") return reply({ data: [{ spend: "123.45", reach: "900", clicks: "30" }] });
  if (method === "POST" && ["campaigns", "adsets", "adcreatives", "ads", "leadgen_forms"].includes(last)) return make(last);
  if (method === "GET" && path.startsWith("ads_")) return reply({ effective_status: "PENDING_REVIEW" });
  if (method === "GET") return reply({ permalink: `https://www.instagram.com/p/${path}/`, permalink_url: `/901/posts/${path}`, like_count: 12, comments_count: 3, likes: { summary: { total_count: 5 } }, comments: { summary: { total_count: 2 } }, access_token: `page-${path}` });
  return reply({ success: true });
}

globalThis.fetch = async (url, options) => {
  if (String(url).startsWith("https://graph.facebook.com/")) return fakeMeta(String(url), options);
  if (String(url).startsWith("https://generativelanguage.googleapis.com/")) return fakeGoogle(options);
  if (String(url).startsWith("https://res.cloudinary.com/")) return new Response(`photo ${url}`, { status: google.down ? 500 : 200 });
  if (!String(url).startsWith("https://api.razorpay.com/")) return realFetch(url, options);
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const refunding = /\/payments\/([^/]+)\/refund(s?)$/.exec(url);
  if (refunding?.[2]) return reply({ items: route.refunds.filter((item) => item.payment_id === refunding[1]) });
  if (refunding) {
    if (route.mode === "refused") return reply({ error: { description: "Not enough balance" } }, 400);
    const refund = { ...JSON.parse(options.body), id: `rfnd_${route.refunds.length + 1}`, payment_id: refunding[1], status: route.mode === "pending" ? "pending" : "processed" };
    route.refunds.push(refund);
    if (route.mode === "timeout") throw new Error("timed out");
    return reply(refund);
  }
  const payment = /\/payments\/([^/]+)\/transfers$/.exec(url)?.[1];
  if (payment && options.method === "GET") return reply({ items: route.transfers.filter((item) => item.source === payment) });
  if (payment) {
    if (route.mode === "refused") return reply({ error: { description: "Account not activated" } }, 400);
    const transfer = { ...JSON.parse(options.body).transfers[0], id: `trf_${route.transfers.length + 1}`, source: payment, status: route.mode === "pending" ? "pending" : "processed" };
    if (route.mode !== "lost") route.transfers.push(transfer);
    if (["timeout", "lost"].includes(route.mode)) throw new Error("timed out");
    return reply({ items: [transfer] });
  }
  if (options.method === "GET" && /\/orders\/[^/]+\/payments$/.test(url)) return reply({ items: route.captured?.[url.split("/").at(-2)] || [] });
  if (options.method === "GET") return reply({ id: url.split("/").at(-1), amount_refunded: route.refunds.filter((item) => item.payment_id === url.split("/").at(-1)).reduce((total, item) => total + item.amount, 0) });
  const order = { id: `order_${crypto.randomBytes(6).toString("hex")}`, currency: "INR", ...JSON.parse(options.body) };
  razorpayOrders.push(order);
  return new Response(JSON.stringify(order), { status: 200 });
};

async function start(port = 0) {
  const mongo = await MongoMemoryServer.create({ binary: { version: "7.0.24" }, instance: { launchTimeout: 60000 } });
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const server = require("../src/app").listen(port);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(method, path, { token, body, raw, headers } = {}) {
    const response = await realFetch(base + path, {
      method,
      headers: { ...(raw instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
      body: raw ?? (body ? JSON.stringify(body) : undefined)
    });
    return { status: response.status, data: await response.json() };
  }

  return {
    call,
    async stop() {
      server.close();
      server.closeAllConnections();
      await mongoose.disconnect();
      await mongo.stop();
    }
  };
}

let count = 0;
async function makeUser(role = "customer") {
  count += 1;
  const user = await User.create({ name: `${role} ${count}`, email: `${role}${count}@example.com`, role, ...hashPassword("password1") });
  return { user, token: signToken({ id: user._id, role }) };
}

const shop = {
  shopName: "Gadwal Weavers",
  contactName: "Lakshmi",
  phone: "9876543210",
  craft: "Gadwal",
  pickupAddress: { line: "1 Loom Street", city: "Gadwal", state: "Telangana", pincode: "509125" }
};
const applicationFor = (user, overrides = {}) => ({
  ...shop,
  businessType: "Individual weaver",
  source: "We weave the sarees ourselves",
  years: 12,
  kinds: ["Handloom"],
  sareeTypes: ["Gadwal Pattu"],
  lowestPrice: 8000,
  highestPrice: 45000,
  monthlyStock: "11 to 50",
  pan: "ABCDE1234F",
  panName: "Lakshmi",
  samplePhotos: [`${uploads.photo}?sahanvi/applications/${user._id}/sample`],
  panCard: { id: `sahanvi/applications/${user._id}/pan`, format: "jpg" },
  bankProof: { id: `sahanvi/applications/${user._id}/bank`, format: "jpg" },
  bank: { accountHolder: "Lakshmi", accountNumber: "111122223333", confirmAccountNumber: "111122223333", ifsc: "SBIN0001234" },
  agreed: true,
  ...overrides
});
const delivery = { name: "Asha", email: "asha@example.com", phone: "9876500000", line: "2 Lake Road", city: "Hyderabad", state: "Telangana", pincode: "500035" };
const listing = { kind: "Handloom", category: "Heritage Sarees", type: "Gadwal Pattu", name: "Gadwal Silk", price: 10000, stock: 1, imageUrl: "https://example.com/a.jpg" };

async function verifyBank(call, admin, id) {
  const { data } = await call("GET", `/api/admin/vendors/${id}/bank`, { token: admin.token });
  return call("POST", `/api/admin/vendors/${id}/bank/verify`, { token: admin.token, body: { updatedAt: data.updatedAt } });
}

async function makeVendor(call, admin, overrides = {}) {
  const account = await makeUser();
  const { data: vendor } = await call("POST", "/api/vendors/apply", { token: account.token, body: applicationFor(account.user, overrides) });
  await verifyBank(call, admin, vendor._id);
  await call("PATCH", `/api/admin/vendors/${vendor._id}`, { token: admin.token, body: { status: "approved", checks: ["phone", "identity", "address", "craft"] } });
  return { ...account, vendor };
}

async function makeLiveSaree(call, admin, seller, overrides = {}) {
  const { data: saree } = await call("POST", "/api/vendors/me/sarees", { token: seller.token, body: { ...listing, ...overrides } });
  await call("PATCH", `/api/admin/sarees/${saree._id}`, { token: admin.token, body: { reviewStatus: "approved" } });
  return saree;
}

const makeOwnSaree = (overrides = {}) => Saree.create({ ...listing, code: `OWN${(count += 1)}`, ...overrides });

function signedPayment(razorpayOrderId, paymentId = "pay_1") {
  return {
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: crypto.createHmac("sha256", "rzp-secret").update(`${razorpayOrderId}|${paymentId}`).digest("hex")
  };
}

async function buy(call, customer, codes) {
  const checkout = await call("POST", "/api/payments/checkout", {
    token: customer.token,
    body: { delivery, items: codes.map((code) => ({ code, quantity: 1 })) }
  });
  const paid = await call("POST", "/api/payments/verify", { token: customer.token, body: signedPayment(checkout.data.order.id) });
  return { checkout: checkout.data, paid };
}

module.exports = { start, uploads, applicationFor, verifyBank, makeUser, makeVendor, makeLiveSaree, makeOwnSaree, signedPayment, buy, shop, delivery, listing, razorpayOrders, route, google, meta };
