const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const h = require("./helpers");
const Order = require("../src/models/Order");
const User = require("../src/models/User");
const Fulfilment = require("../src/models/Fulfilment");

let app;
before(async () => { app = await h.start(); });
after(() => app.stop());

const post = (path, body, token) => app.call("POST", path, { body, token });
const start = async (email, { saree, token, retryOf } = {}) => {
  const item = saree || (await h.makeOwnSaree());
  return { saree: item, ...(await post("/api/payments/checkout", { delivery: { ...h.delivery, email }, items: [{ code: item.code }], retryOf }, token)) };
};
const pay = (checkout, token) => post("/api/payments/verify", h.signedPayment(checkout.data.order.id), token);
const myOrders = (token) => app.call("GET", "/api/payments/orders", { token });

test("a new buyer pays without signing up, and gets an account and is signed in", async () => {
  const checkout = await start("New.Buyer@example.com");
  assert.equal(checkout.status, 201);
  assert.equal(await User.countDocuments({ email: "new.buyer@example.com" }), 0, "no account until they pay");
  const [first] = await Promise.all([pay(checkout), pay(checkout)]);
  assert.equal(first.data.account, "created");
  const users = await User.find({ email: "new.buyer@example.com" });
  assert.equal(users.length, 1);
  assert.deepEqual([users[0].name, users[0].phone, users[0].role, users[0].emailVerified], ["Asha", "9876500000", "customer", false]);
  const mine = await myOrders(first.data.token);
  assert.equal(mine.data.length, 1);
  assert.equal(await Fulfilment.countDocuments({ order: mine.data[0]._id }), 1);
});

test("nothing is created without a real payment", async () => {
  const checkout = await start("unpaid@example.com");
  const forged = { ...h.signedPayment(checkout.data.order.id), razorpay_signature: "0".repeat(64) };
  assert.equal((await post("/api/payments/verify", forged)).status, 400);
  assert.equal(await User.countDocuments({ email: "unpaid@example.com" }), 0);
});

test("using someone's email files the order with them but never opens their account", async () => {
  const { user, token } = await h.makeUser();
  const paid = await pay(await start(user.email));
  assert.deepEqual([paid.status, paid.data.account, paid.data.token, paid.data.user], [200, "existing", undefined, undefined]);
  assert.equal((await myOrders(token)).data.length, 1);
});

test("a second guest order with the same email ends the first buyer's session", async () => {
  const first = await start("shared@example.com");
  const one = (await pay(first)).data;
  const two = (await pay(await start("shared@example.com"))).data;
  assert.equal(two.token, undefined);
  assert.equal((await myOrders(one.token)).status, 401);
  assert.equal((await pay(first)).data.token, undefined, "replaying the first payment gives no new session");
});

test("an unproven email cannot claim old orders or open a shop", async () => {
  await Order.create({ customerName: "Old", customerEmail: "old@example.com", customerPhone: "1", address: "Private address", subtotal: 1, razorpayOrderId: "old_1" });
  const { token } = (await pay(await start("old@example.com"))).data;
  assert.ok(!JSON.stringify((await myOrders(token)).data).includes("Private address"));
  const user = await User.findOne({ email: "old@example.com" });
  assert.equal((await post("/api/vendors/apply", h.applicationFor(user), token)).status, 403);
});

test("setting a password from the email proves the address, signs in, and ends old sessions", async () => {
  const { token } = (await pay(await start("owner@example.com"))).data;
  const raw = "known-token";
  await User.updateOne({ email: "owner@example.com" }, { resetPasswordToken: crypto.createHash("sha256").update(raw).digest("hex") });
  assert.equal((await post("/api/auth/reset-password", { token: raw, password: "newpassword" })).status, 200);
  assert.equal((await myOrders(token)).status, 401);
  const login = await post("/api/auth/login", { email: "owner@example.com", password: "newpassword" });
  assert.equal(login.status, 200);
  assert.equal((await myOrders(login.data.token)).data.length, 1);
  assert.equal((await app.call("GET", "/api/auth/me", { token })).status, 401);
});

test("a guest can close the payment window and try again at once", async () => {
  const first = await start("retry@example.com");
  assert.equal((await start("retry@example.com", { saree: first.saree })).status, 409, "held by the first attempt");
  const second = await start("retry@example.com", { saree: first.saree, retryOf: first.data.order.id });
  assert.equal(second.status, 201);
  assert.equal((await pay(second)).data.paymentStatus, "paid");
});

test("the webhook creates the account too, if the buyer closes the browser", async () => {
  const checkout = await start("closed@example.com");
  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_hook", order_id: checkout.data.order.id } } } });
  const signature = crypto.createHmac("sha256", "hook-secret").update(raw).digest("hex");
  await app.call("POST", "/api/payments/webhook", { raw, headers: { "x-razorpay-signature": signature } });
  const user = await User.findOne({ email: "closed@example.com" });
  const order = await Order.findOne({ razorpayOrderId: checkout.data.order.id });
  assert.equal(String(order.customer), String(user._id));
  assert.equal(await Fulfilment.countDocuments({ order: order._id }), 1);
});
