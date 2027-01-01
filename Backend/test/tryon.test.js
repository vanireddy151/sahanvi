const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const h = require("./helpers");
const TryOn = require("../src/models/TryOn");
const { jobs } = require("../src/services/gemini");

const photo = (name) => `https://res.cloudinary.com/demo/image/upload/${name}.jpg`;

let app;
let saree;
before(async () => { app = await h.start(); saree = await h.makeOwnSaree({ imageUrl: photo("whole"), palluImageUrl: photo("pallu"), borderImageUrl: "https://example.com/elsewhere.jpg" }); });
after(() => app.stop());
beforeEach(() => {
  Object.assign(process.env, { GEMINI_API_KEY: "key", TRYON_PRICE: "49", TRYON_PICTURES: "" });
  Object.assign(h.google, { next: "completed", down: false });
  h.route.mode = "processed";
});

let payments = 0;
const post = (path, token, body) => app.call("POST", `/api/tryon${path}`, { token, body });
const get = (path, token) => app.call("GET", `/api/tryon${path}`, { token });
const start = (token) => post("/start", token, { code: saree.code });
async function paidPass() {
  const { user, token } = await h.makeUser();
  const { data } = await start(token);
  const paymentId = `pay_try${(payments += 1)}`;
  await post("/verify", token, h.signedPayment(data.order.id, paymentId));
  return { user, token, id: data.pass._id, orderId: data.order.id, paymentId };
}
function sendPhoto({ token, id }, { agreed = "true", type = "image/jpeg", photo = true } = {}) {
  const form = new FormData();
  if (photo) form.append("photo", new Blob(["face"], { type }), "me.jpg");
  form.append("agreed", agreed);
  form.append("code", saree.code);
  return app.call("POST", `/api/tryon/${id}/photo`, { token, raw: form });
}
// Waits as the browser does, until the picture is made or has failed.
async function finish({ id, token }) {
  for (;;) {
    const reply = await get(`/${id}/result`, token);
    if (reply.data.state !== "working") return reply;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}
const stateOf = async ({ id }) => (await TryOn.findById(id)).state;

test("try-on stays off until there is a key and a price", async () => {
  const { token } = await h.makeUser();
  for (const settings of [{ GEMINI_API_KEY: "" }, { GEMINI_API_KEY: "key", TRYON_PRICE: "" }, { TRYON_PRICE: "free" }]) {
    Object.assign(process.env, settings);
    assert.deepEqual((await get("/config")).data, { enabled: false });
    assert.equal((await start(token)).status, 503);
  }
  process.env.TRYON_PRICE = "49";
  assert.deepEqual((await get("/config")).data, { enabled: true, price: 49, pictures: 5 });
});

test("a customer pays once and gets five pictures", async () => {
  const pass = await paidPass();
  assert.equal(h.razorpayOrders.find((order) => order.id === pass.orderId).amount, 4900);
  assert.equal((await sendPhoto(pass)).status, 202);
  const { data } = await finish(pass);
  const sent = h.google.jobs.at(-1);
  assert.equal(sent.store, false, "Google is told not to keep the photo");
  const [text, face, whole, pallu, ...others] = sent.input.map((part) => part.text || Buffer.from(part.data, "base64").toString());
  assert.match(text, /saree/);
  assert.equal(face, "face");
  assert.match(whole, /whole/);
  assert.match(pallu, /pallu/);
  assert.equal(others.length, 0, "photos kept elsewhere are never fetched");
  assert.deepEqual([data.state, data.left], ["ready", 4]);
  assert.match(data.image, /^data:image\/jpeg/);
  assert.equal((await start(pass.token)).data.order, undefined, "no new payment while pictures are left");
  assert.equal((await post(`/${pass.id}/refund`, pass.token)).status, 409);
  assert.ok(!JSON.stringify(await TryOn.findById(pass.id)).includes("base64"), "no photo is stored");
  assert.match((await get(`/${pass.id}/result`, pass.token)).data.image, /^data:/, "it can be fetched again for a while");
  assert.equal((await get("/passes", pass.token)).data[0].left, 4, "and is counted once");
  for (const left of [3, 2, 1, 0]) {
    await sendPhoto(pass);
    const replies = await Promise.all([finish(pass), finish(pass)]);
    assert.ok(replies.every((reply) => reply.data.left === left && reply.data.image));
  }
  assert.equal(await stateOf(pass), "done");
  assert.equal((await sendPhoto(pass)).status, 409, "a sixth needs a new pack");
  assert.ok((await start(pass.token)).data.order);
});

test("nothing is made without payment, permission or a proper photo", async () => {
  const { token } = await h.makeUser();
  const { data } = await start(token);
  const unpaid = { token, id: data.pass._id };
  assert.equal((await sendPhoto(unpaid)).status, 409);
  assert.equal((await post("/verify", token, { ...h.signedPayment(data.order.id), razorpay_signature: "x" })).status, 400);
  assert.equal(await stateOf(unpaid), "awaiting_payment");
  const pass = await paidPass();
  assert.equal((await sendPhoto(pass, { agreed: "false" })).status, 400);
  assert.equal((await sendPhoto(pass, { photo: false })).status, 400);
  assert.equal((await sendPhoto(pass, { type: "image/heic" })).status, 400);
  assert.equal(await stateOf(pass), "ready");
});

test("a pass belongs to the person who paid", async () => {
  const pass = await paidPass();
  const other = await h.makeUser();
  const stolen = { token: other.token, id: pass.id };
  assert.equal((await sendPhoto(stolen)).status, 409);
  assert.equal((await get(`/${pass.id}/result`, other.token)).status, 404);
  assert.equal((await post(`/${pass.id}/refund`, other.token)).status, 409);
  assert.equal((await post("/verify", other.token, h.signedPayment(pass.orderId))).status, 404);
  assert.equal((await get("/passes")).status, 401);
});

test("two requests at once make only one picture", async () => {
  const pass = await paidPass();
  const before = h.google.jobs.length;
  const replies = await Promise.all([sendPhoto(pass), sendPhoto(pass)]);
  assert.deepEqual(replies.map((reply) => reply.status).sort(), [202, 409]);
  assert.equal(h.google.jobs.length, before + 1);
});

test("a failed picture gives the pass back, and it can be used again", async () => {
  const pass = await paidPass();
  h.google.down = true;
  assert.equal((await sendPhoto(pass)).status, 502);
  assert.equal(await stateOf(pass), "ready");
  for (const problem of ["safety", "internal", "timeout", "empty", "lost"]) {
    Object.assign(h.google, { down: false, next: problem === "lost" ? "never" : problem });
    await sendPhoto(pass);
    if (problem === "lost") jobs.clear();
    const { data } = await finish(pass);
    assert.equal(data.state, "ready", problem);
    assert.match(data.error, problem === "safety" ? /fully clothed/ : problem === "lost" ? /lost/ : /could not be made/);
    assert.equal(data.left, 5, "a failed picture is not counted");
  }
  const again = await start(pass.token);
  assert.equal(again.data.pass._id, pass.id, "no second payment while one is unused");
  assert.equal(again.data.order, undefined);
});

test("a picture that never finishes is given back", async () => {
  const pass = await paidPass();
  h.google.next = "never";
  await sendPhoto(pass);
  assert.equal((await get(`/${pass.id}/result`, pass.token)).data.state, "working");
  await TryOn.updateOne({ _id: pass.id }, { startedAt: new Date(Date.now() - 6 * 60 * 1000) });
  assert.equal((await get(`/${pass.id}/result`, pass.token)).data.state, "ready");
});

test("an unused pass is refunded once", async () => {
  const pass = await paidPass();
  const refunds = () => h.route.refunds.filter((item) => item.payment_id === pass.paymentId);
  h.route.mode = "refused";
  assert.equal((await post(`/${pass.id}/refund`, pass.token)).status, 502);
  assert.equal(await stateOf(pass), "ready");
  // Razorpay refunds, but its answer is lost.
  h.route.mode = "timeout";
  assert.equal((await post(`/${pass.id}/refund`, pass.token)).status, 502);
  assert.equal(await stateOf(pass), "refunding");
  assert.equal((await sendPhoto(pass)).status, 409, "a pass being refunded cannot be used");
  h.route.mode = "processed";
  await TryOn.updateOne({ _id: pass.id }, { startedAt: new Date(Date.now() - 6 * 60 * 1000) });
  assert.equal((await post(`/${pass.id}/refund`, pass.token)).data.state, "refunded");
  assert.equal(refunds().length, 1);
  assert.equal(refunds()[0].amount, 4900);
});

test("a payment is found even if the browser closed", async () => {
  const first = await h.makeUser();
  const one = (await start(first.token)).data;
  h.route.captured = { [one.order.id]: [{ id: "pay_lost", status: "captured" }] };
  assert.equal((await get("/passes", first.token)).data[0].state, "ready");

  const second = await h.makeUser();
  const two = (await start(second.token)).data;
  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_hook", order_id: two.order.id } } } });
  await app.call("POST", "/api/payments/webhook", { raw, headers: { "x-razorpay-signature": crypto.createHmac("sha256", "hook-secret").update(raw).digest("hex") } });
  assert.equal(await stateOf({ id: two.pass._id }), "ready");
});
