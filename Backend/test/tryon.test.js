const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const h = require("./helpers");
const Look = require("../src/models/Look");
const TryOn = require("../src/models/TryOn");
const { failStuckLooks } = require("../src/services/tryon");

const photo = (name) => `https://res.cloudinary.com/demo/image/upload/${name}.jpg`;
const DAY = 24 * 60 * 60 * 1000;

let app;
let saree;
let codes;
before(async () => {
  app = await h.start();
  saree = await h.makeOwnSaree({ imageUrl: photo("whole"), palluImageUrl: photo("pallu"), borderImageUrl: "https://example.com/elsewhere.jpg" });
  codes = [saree.code];
  for (let i = 0; i < 5; i += 1) codes.push((await h.makeOwnSaree({ imageUrl: photo(`other${i}`) })).code);
});
after(() => app.stop());
beforeEach(() => {
  Object.assign(process.env, { GEMINI_API_KEY: "key", TRYON_PRICE: "49", TRYON_PICTURES: "" });
  Object.assign(h.google, { next: "completed", down: false });
  h.route.mode = "processed";
});

let payments = 0;
const post = (path, token, body) => app.call("POST", `/api/tryon${path}`, { token, body });
const get = (path, token) => app.call("GET", `/api/tryon${path}`, { token });
async function paidPack() {
  const { user, token } = await h.makeUser();
  const { data } = await post("/start", token);
  const paymentId = `pay_try${(payments += 1)}`;
  await post("/verify", token, h.signedPayment(data.order.id, paymentId));
  const { pack } = (await get("/library", token)).data;
  return { user, token, id: pack._id, orderId: data.order.id, paymentId };
}
let address = 0;
function make({ token }, chosen = [saree.code], { agreed = "true", type = "image/jpeg", withPhoto = true } = {}) {
  const form = new FormData();
  if (withPhoto) form.append("photo", new Blob(["face"], { type }), "me.jpg");
  form.append("agreed", agreed);
  form.append("codes", chosen.join(","));
  // Each request comes from its own address, so the rate limit stays out of the way.
  return app.call("POST", "/api/tryon/make", { token, raw: form, headers: { "X-Forwarded-For": `10.0.0.${(address += 1)}` } });
}
// Waits as the browser does, until every picture is made or has failed.
async function finished({ token }) {
  for (;;) {
    const { data } = await get("/library", token);
    if (!data.looks.some((look) => look.state === "making")) return data;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

test("the Trial Room stays closed until there is a key and a price", async () => {
  const { token } = await h.makeUser();
  for (const [settings, missing] of [[{ GEMINI_API_KEY: " " }, "GEMINI_API_KEY"], [{ GEMINI_API_KEY: "key", TRYON_PRICE: "" }, "TRYON_PRICE"], [{ TRYON_PRICE: "free" }, "TRYON_PRICE"]]) {
    Object.assign(process.env, settings);
    assert.deepEqual((await get("/config")).data, { enabled: false, missing: [missing] });
    assert.equal((await post("/start", token)).status, 503);
  }
  process.env.TRYON_PRICE = " ₹49 ";
  assert.deepEqual((await get("/config")).data, { enabled: true, price: 49, pictures: 5, keepDays: 7 });
});

test("one payment makes five pictures, from one photo", async () => {
  const pack = await paidPack();
  assert.equal(h.razorpayOrders.find((order) => order.id === pack.orderId).amount, 4900);
  assert.equal((await make(pack, codes.slice(0, 3))).status, 202);
  let data = await finished(pack);
  assert.equal(data.pack.left, 2);
  assert.deepEqual(data.looks.map((look) => look.state), ["ready", "ready", "ready"]);
  assert.equal(data.looks[0].image, undefined, "the list does not carry the pictures");
  const image = (await get(`/looks/${data.looks[0]._id}`, pack.token)).data.image;
  assert.equal(image, `data:image/jpeg;base64,${Buffer.from("face").toString("base64")}`);

  assert.match((await make(pack, codes.slice(0, 3))).data.message, /2 pictures left/);
  assert.equal((await post("/start", pack.token)).data.order, undefined, "no new payment while pictures are left");
  await make(pack, codes.slice(3, 5));
  data = await finished(pack);
  assert.equal(data.pack, null);
  assert.equal(data.looks.length, 5);
  assert.equal((await make(pack)).status, 409);
  assert.ok((await post("/start", pack.token)).data.order, "a new pack is needed");
});

test("Google gets only our own photos, and is told not to keep them", async () => {
  const pack = await paidPack();
  await make(pack);
  await finished(pack);
  const sent = h.google.jobs.at(-1);
  assert.equal(sent.store, false);
  const [words, face, whole, pallu, ...others] = sent.input.map((part) => part.text || Buffer.from(part.data, "base64").toString());
  assert.match(words, /saree/);
  assert.equal(face, "face");
  assert.match(whole, /whole/);
  assert.match(pallu, /pallu/);
  assert.equal(others.length, 0);
});

test("pictures are kept for one week, and can be deleted sooner", async () => {
  const pack = await paidPack();
  await make(pack, codes.slice(0, 2));
  const { looks } = await finished(pack);
  const days = (new Date(looks[0].expiresAt) - Date.now()) / DAY;
  assert.ok(days > 6.9 && days <= 7);
  const index = (await Look.collection.indexes()).find((item) => item.key.expiresAt);
  assert.equal(index.expireAfterSeconds, 0, "MongoDB deletes them by itself");

  assert.equal((await app.call("DELETE", `/api/tryon/looks/${looks[0]._id}`, { token: pack.token })).status, 200);
  assert.equal(await Look.countDocuments({ _id: looks[0]._id }), 0);
  await Look.updateOne({ _id: looks[1]._id }, { expiresAt: new Date(Date.now() - 1000) });
  assert.equal((await get(`/looks/${looks[1]._id}`, pack.token)).status, 404);
  assert.equal((await get("/library", pack.token)).data.looks.length, 0);
});

test("nothing is made without payment, permission or a proper photo", async () => {
  const { token } = await h.makeUser();
  const { data } = await post("/start", token);
  assert.equal((await make({ token })).status, 409);
  assert.equal((await post("/verify", token, { ...h.signedPayment(data.order.id), razorpay_signature: "x" })).status, 400);
  assert.equal((await make({ token })).status, 409);
  const pack = await paidPack();
  assert.equal((await make(pack, [saree.code], { agreed: "false" })).status, 400);
  assert.equal((await make(pack, [saree.code], { withPhoto: false })).status, 400);
  assert.equal((await make(pack, [saree.code], { type: "image/heic" })).status, 400);
  assert.equal((await make(pack, [])).status, 400);
  assert.equal((await make(pack, codes)).status, 400, "six at once");
  assert.equal((await make(pack, [saree.code, "NOPE"])).status, 409);
  assert.equal((await get("/library", pack.token)).data.pack.left, 5);
});

test("a library is private", async () => {
  const pack = await paidPack();
  await make(pack);
  const { looks } = await finished(pack);
  const other = await h.makeUser();
  assert.equal((await get("/library")).status, 401);
  assert.equal((await get(`/looks/${looks[0]._id}`)).status, 401);
  assert.equal((await get(`/looks/${looks[0]._id}`, other.token)).status, 404);
  assert.equal((await app.call("DELETE", `/api/tryon/looks/${looks[0]._id}`, { token: other.token })).status, 404);
  assert.equal((await get("/library", other.token)).data.looks.length, 0);
  assert.equal((await make(other)).status, 409);
  assert.equal((await post("/verify", other.token, h.signedPayment(pack.orderId))).status, 404);
  assert.equal((await post(`/${pack.id}/refund`, other.token)).status, 409);
});

test("requests at the same moment cannot use more than was paid for", async () => {
  const pack = await paidPack();
  const before = h.google.jobs.length;
  const replies = await Promise.all([1, 2, 3].map(() => make(pack, codes.slice(0, 3))));
  assert.deepEqual(replies.map((reply) => reply.status).sort(), [202, 409, 409]);
  await finished(pack);
  assert.equal(h.google.jobs.length, before + 3);
});

test("a picture that cannot be made is not counted", async () => {
  const pack = await paidPack();
  for (const [problem, words] of [["safety", /fully clothed/], ["internal", /could not be made/], ["timeout", /could not be made/], ["empty", /could not be made/]]) {
    h.google.next = problem;
    await make(pack);
    const data = await finished(pack);
    assert.match(data.looks[0].error, words);
    assert.equal(data.pack.left, 5);
  }
  Object.assign(h.google, { next: "completed", down: true });
  await make(pack);
  assert.equal((await finished(pack)).pack.left, 5, "a saree photo that did not load");

  // The server restarts halfway.
  Object.assign(h.google, { next: "never", down: false });
  await make(pack, codes.slice(0, 2));
  assert.equal((await get("/library", pack.token)).data.pack.left, 3);
  await Look.collection.updateMany({ state: "making" }, { $set: { createdAt: new Date(Date.now() - 6 * 60 * 1000) } });
  await Promise.all([failStuckLooks(), failStuckLooks(), get("/library", pack.token)]);
  assert.equal((await get("/library", pack.token)).data.pack.left, 5, "given back once");
});

test("an unused pack is refunded once", async () => {
  const pack = await paidPack();
  const stateOf = async () => (await TryOn.findById(pack.id)).state;
  const refunds = () => h.route.refunds.filter((item) => item.payment_id === pack.paymentId);
  h.route.mode = "refused";
  assert.equal((await post(`/${pack.id}/refund`, pack.token)).status, 502);
  assert.equal(await stateOf(), "ready");
  // Razorpay refunds, but its answer is lost.
  h.route.mode = "timeout";
  assert.equal((await post(`/${pack.id}/refund`, pack.token)).status, 502);
  assert.equal(await stateOf(), "refunding");
  assert.equal((await make(pack)).status, 409, "a pack being refunded cannot be used");
  h.route.mode = "processed";
  await TryOn.updateOne({ _id: pack.id }, { refundStartedAt: new Date(Date.now() - 6 * 60 * 1000) });
  assert.equal((await post(`/${pack.id}/refund`, pack.token)).data.state, "refunded");
  assert.equal(refunds().length, 1);
  assert.equal(refunds()[0].amount, 4900);

  const used = await paidPack();
  await make(used);
  await finished(used);
  assert.equal((await post(`/${used.id}/refund`, used.token)).status, 409);
});

test("a payment is found even if the browser closed", async () => {
  const first = await h.makeUser();
  const one = (await post("/start", first.token)).data;
  h.route.captured = { [one.order.id]: [{ id: "pay_lost", status: "captured" }] };
  assert.equal((await get("/library", first.token)).data.pack.left, 5);

  const second = await h.makeUser();
  const two = (await post("/start", second.token)).data;
  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_hook", order_id: two.order.id } } } });
  await app.call("POST", "/api/payments/webhook", { raw, headers: { "x-razorpay-signature": crypto.createHmac("sha256", "hook-secret").update(raw).digest("hex") } });
  assert.equal((await get("/library", second.token)).data.pack.left, 5);
});
