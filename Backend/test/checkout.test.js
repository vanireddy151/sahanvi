const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const h = require("./helpers");
const Order = require("../src/models/Order");
const Saree = require("../src/models/Saree");
const Fulfilment = require("../src/models/Fulfilment");

let app, admin, customer;
before(async () => {
  app = await h.start();
  admin = await h.makeUser("admin");
  customer = await h.makeUser();
});
after(() => app.stop());

const checkout = (who, items, delivery = h.delivery) =>
  app.call("POST", "/api/payments/checkout", { token: who?.token, body: { delivery, items } });

test("checkout needs a signed-in customer", async () => {
  assert.equal((await checkout(null, [{ code: "X" }])).status, 401);
});

test("the price comes from the database, whatever the browser sends", async () => {
  const saree = await h.makeOwnSaree({ price: 25000 });
  const { status, data } = await checkout(customer, [{ code: saree.code, quantity: 1, price: "₹1" }]);
  assert.equal(status, 201);
  assert.equal(data.total, 26250);
  assert.equal(h.razorpayOrders.at(-1).amount, 2625000);
});

test("a one-off saree cannot be sold twice", async () => {
  const saree = await h.makeOwnSaree();
  const shoppers = await Promise.all([h.makeUser(), h.makeUser(), h.makeUser()]);
  const results = await Promise.all(shoppers.map((who) => checkout(who, [{ code: saree.code }])));
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409, 409]);
  assert.equal((await Saree.findById(saree._id)).stock, 0);
});

test("if one item is unavailable, nothing stays reserved", async () => {
  const good = await h.makeOwnSaree({ stock: 2 });
  const low = await h.makeOwnSaree({ stock: 1 });
  assert.equal((await checkout(customer, [{ code: good.code }, { code: low.code, quantity: 2 }])).status, 409);
  assert.equal((await Saree.findById(good._id)).stock, 2);
  assert.equal((await Saree.findById(low._id)).stock, 1);
});

test("bad quantities, addresses and hidden sarees are refused", async () => {
  const hidden = await h.makeOwnSaree({ availability: "hidden" });
  const pending = await h.makeOwnSaree({ reviewStatus: "pending" });
  const ok = await h.makeOwnSaree();
  for (const quantity of [0, -1, 1.5, 99]) assert.equal((await checkout(customer, [{ code: ok.code, quantity }])).status, 400);
  assert.equal((await checkout(customer, [{ code: hidden.code }])).status, 409);
  assert.equal((await checkout(customer, [{ code: pending.code }])).status, 409);
  assert.equal((await checkout(customer, [{ code: ok.code }], { ...h.delivery, pincode: "12" })).status, 400);
});

test("a forged signature or someone else's order is not accepted", async () => {
  const saree = await h.makeOwnSaree();
  const { data } = await checkout(customer, [{ code: saree.code }]);
  const good = h.signedPayment(data.order.id);
  const verify = (who, body) => app.call("POST", "/api/payments/verify", { token: who.token, body });
  assert.equal((await verify(customer, { ...good, razorpay_signature: "0".repeat(64) })).status, 400);
  assert.equal((await verify(await h.makeUser(), good)).status, 404);
  assert.equal((await Order.findOne({ razorpayOrderId: data.order.id })).paymentStatus, "awaiting_payment");
});

test("one order is split by seller, with commission, exactly once", async () => {
  const a = await h.makeVendor(app.call, admin);
  const b = await h.makeVendor(app.call, admin, { shopName: "Ikat House" });
  const sa = await h.makeLiveSaree(app.call, admin, a, { price: 9999 });
  const sb = await h.makeLiveSaree(app.call, admin, b, { price: 20000 });
  const own = await h.makeOwnSaree({ price: 5000 });
  const { data } = await checkout(customer, [sa, sb, own].map(({ code }) => ({ code })));
  const body = h.signedPayment(data.order.id);
  await Promise.all([1, 2, 3].map(() => app.call("POST", "/api/payments/verify", { token: customer.token, body })));

  const order = await Order.findOne({ razorpayOrderId: data.order.id });
  const parts = await Fulfilment.find({ order: order._id });
  assert.equal(order.paymentStatus, "paid");
  assert.equal(parts.length, 3);
  const mine = (vendor) => parts.find((part) => String(part.vendor || "") === String(vendor || ""));
  assert.equal(mine(a.vendor._id).commission, 1000);
  assert.equal(mine(a.vendor._id).vendorAmount, 9999 - 1000 + 500);
  assert.equal(mine(b.vendor._id).vendorAmount, 20000 - 1000 + 1000);
  assert.equal(mine(null).vendorAmount, 0);
  assert.equal(parts.reduce((sum, part) => sum + part.subtotal + part.gst, 0), order.total);
});

test("an abandoned checkout returns the stock", async () => {
  const saree = await h.makeOwnSaree();
  const { data } = await checkout(await h.makeUser(), [{ code: saree.code }]);
  await Order.updateOne({ razorpayOrderId: data.order.id }, { holdExpiresAt: new Date(Date.now() - 1000) });
  const list = await app.call("GET", "/api/sarees");
  assert.ok(list.data.some((item) => item.code === saree.code));
});

test("paying late succeeds if the saree is still there, otherwise flags a refund", async () => {
  for (const resold of [false, true]) {
    const saree = await h.makeOwnSaree();
    const late = await h.makeUser();
    const { data } = await checkout(late, [{ code: saree.code }]);
    await Order.updateOne({ razorpayOrderId: data.order.id }, { holdExpiresAt: new Date(Date.now() - 1000) });
    await app.call("GET", "/api/sarees");
    if (resold) await h.buy(app.call, customer, [saree.code]);
    const result = await app.call("POST", "/api/payments/verify", { token: late.token, body: h.signedPayment(data.order.id) });
    assert.equal(result.data.paymentStatus, resold ? "needs_refund" : "paid");
    assert.equal((await Saree.findById(saree._id)).stock, 0);
  }
});

test("the webhook records a payment only when correctly signed", async () => {
  const saree = await h.makeOwnSaree();
  const { data } = await checkout(customer, [{ code: saree.code }]);
  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_hook", order_id: data.order.id } } } });
  const send = (signature) => app.call("POST", "/api/payments/webhook", { raw, headers: { "x-razorpay-signature": signature } });
  assert.equal((await send("bad")).status, 400);
  assert.equal((await send(crypto.createHmac("sha256", "hook-secret").update(raw).digest("hex"))).status, 200);
  const order = await Order.findOne({ razorpayOrderId: data.order.id });
  assert.equal(order.paymentStatus, "paid");
  assert.equal(await Fulfilment.countDocuments({ order: order._id }), 1);
});
