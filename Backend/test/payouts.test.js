const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const h = require("./helpers");
const Fulfilment = require("../src/models/Fulfilment");
const { checkPayouts } = require("../src/services/payouts");
const { checkRefunds } = require("../src/services/refunds");

let app, admin, customer;
before(async () => {
  app = await h.start();
  admin = await h.makeUser("admin");
  customer = await h.makeUser();
});
after(() => app.stop());
beforeEach(() => {
  h.route.mode = "processed";
  h.route.transfers.length = 0;
  h.route.refunds.length = 0;
});

const post = (path, who, body) => app.call("POST", path, { token: who.token, body });
const patchSeller = (seller, body) => app.call("PATCH", `/api/admin/vendors/${seller.vendor._id}`, { token: admin.token, body });
const reload = (part) => Fulfilment.findById(part._id);
const longAgo = () => new Date(Date.now() - 10 * 60 * 1000);
const makeOld = (part) => Fulfilment.updateOne({ _id: part._id }, { "payout.startedAt": longAgo(), "refund.startedAt": longAgo() });
const withdraw = (seller) => post("/api/vendors/me/withdraw", seller);
const bank = { accountHolder: "Lakshmi", accountNumber: "123456789012", ifsc: "SBIN0001234" };

async function makeSeller({ verified = true, route = true } = {}) {
  const seller = await h.makeVendor(app.call, admin);
  await app.call("PUT", "/api/vendors/me/bank", { token: seller.token, body: bank });
  if (verified) {
    const seen = (await app.call("GET", `/api/admin/vendors/${seller.vendor._id}/bank`, { token: admin.token })).data;
    await post(`/api/admin/vendors/${seller.vendor._id}/bank/verify`, admin, { updatedAt: seen.updatedAt });
  }
  if (route) assert.equal((await patchSeller(seller, { routeAccountId: "acc_ABCDEF12345678" })).status, 200);
  return seller;
}

let payment = 0;
async function order(seller) {
  const saree = await h.makeLiveSaree(app.call, admin, seller, { price: 20000 });
  const checkout = await app.call("POST", "/api/payments/checkout", { token: customer.token, body: { delivery: h.delivery, items: [{ code: saree.code }] } });
  await post("/api/payments/verify", customer, h.signedPayment(checkout.data.order.id, `pay_route${(payment += 1)}`));
  return Fulfilment.findOne({ "items.code": saree.code });
}
const dispatch = (seller, part) => post(`/api/vendors/me/orders/${part._id}/dispatch`, seller, { courierName: "DTDC", trackingNumber: "T1" });

const receive = (part) => post(`/api/payments/fulfilments/${part._id}/received`, customer);
const closeReturns = (part) => Fulfilment.updateOne({ _id: part._id }, { "payout.releaseAt": longAgo(), returnUntil: longAgo() });

async function delivered(seller, closed = true) {
  const part = await order(seller);
  await dispatch(seller, part);
  await receive(part);
  if (closed) await closeReturns(part);
  return part;
}

test("a seller sees the money once the buyer pays, and can withdraw only after delivery and the return day", async () => {
  const seller = await makeSeller();
  const part = await order(seller);
  const state = async () => (await app.call("GET", "/api/vendors/me/orders", { token: seller.token })).data[0];
  assert.equal((await state()).vendorAmount, 20000);
  assert.equal((await withdraw(seller)).status, 409);
  await dispatch(seller, part);
  assert.equal((await withdraw(seller)).status, 409);
  await receive(part);
  assert.equal((await state()).payoutState, "return_window");
  assert.equal((await withdraw(seller)).status, 409);
  await closeReturns(part);
  assert.equal((await state()).payoutState, "ready");
  assert.equal(h.route.transfers.length, 0, "nothing moves until they ask");

  const results = await Promise.all([withdraw(seller), withdraw(seller), withdraw(seller)]);
  assert.equal(results.reduce((sum, result) => sum + (result.data.amount || 0), 0), 20000);
  assert.equal(h.route.transfers.length, 1);
  assert.equal(h.route.transfers[0].amount, 2000000);
  assert.equal((await state()).payoutState, "paid");
  assert.equal((await post(`/api/admin/fulfilments/${part._id}/payout`, admin, { reference: "UTR" })).status, 409, "not by hand as well");
});

test("without a Razorpay account the withdrawal becomes a request the admin pays", async () => {
  const seller = await makeSeller({ route: false });
  const part = await delivered(seller);
  assert.equal((await withdraw(seller)).status, 200);
  assert.equal((await withdraw(seller)).status, 409);
  assert.equal(h.route.transfers.length, 0);
  assert.equal((await post(`/api/admin/fulfilments/${part._id}/payout`, admin, { reference: "UTR1" })).status, 200);
});

test("an unverified or changed bank account cannot be withdrawn to", async () => {
  const fresh = await makeSeller({ verified: false });
  await delivered(fresh);
  assert.equal((await withdraw(fresh)).status, 409);
  const changed = await makeSeller();
  await delivered(changed);
  await app.call("PUT", "/api/vendors/me/bank", { token: changed.token, body: { ...bank, accountNumber: "999999999999" } });
  assert.equal((await withdraw(changed)).status, 409);
  assert.equal(h.route.transfers.length, 0);
});

test("a timeout after Razorpay paid is never paid again", async () => {
  const seller = await makeSeller();
  const part = await delivered(seller);
  h.route.mode = "timeout";
  await withdraw(seller);
  assert.equal((await reload(part)).payout.state, "sending");
  h.route.mode = "processed";
  assert.equal((await withdraw(seller)).status, 409);
  assert.equal((await post(`/api/admin/fulfilments/${part._id}/send-payout`, admin)).status, 409);
  await makeOld(part);
  await checkPayouts();
  assert.equal((await reload(part)).payout.state, "paid");
  assert.equal(h.route.transfers.length, 1);
});

test("a transfer that never arrived, or was refused, can be retried by the admin", async () => {
  for (const mode of ["lost", "refused"]) {
    h.route.transfers.length = 0;
    const seller = await makeSeller();
    const part = await delivered(seller);
    h.route.mode = mode;
    await withdraw(seller);
    await makeOld(part);
    await checkPayouts();
    assert.equal((await reload(part)).payout.state, "failed");
    h.route.mode = "processed";
    assert.equal((await post(`/api/admin/fulfilments/${part._id}/send-payout`, admin)).status, 200);
    assert.equal(h.route.transfers.length, 1);
  }
});

function sendEvent(kind, entity, secret = "hook-secret") {
  const raw = JSON.stringify({ event: `${kind}.${entity.status}`, payload: { [kind]: { entity } } });
  return app.call("POST", "/api/payments/webhook", { raw, headers: { "x-razorpay-signature": crypto.createHmac("sha256", secret).update(raw).digest("hex") } });
}

test("a pending transfer is completed by the signed webhook", async () => {
  const seller = await makeSeller();
  const part = await delivered(seller);
  h.route.mode = "pending";
  await withdraw(seller);
  const transfer = h.route.transfers[0];
  assert.equal((await reload(part)).payout.state, "sent");
  assert.equal((await sendEvent("transfer", { ...transfer, status: "processed" }, "wrong")).status, 400);
  assert.ok(!(await reload(part)).payout.paidAt);
  await sendEvent("transfer", { ...transfer, status: "processed" });
  await sendEvent("transfer", { ...transfer, status: "failed" });
  assert.equal((await reload(part)).payout.state, "paid");
});

const askReturn = (part) => post(`/api/payments/fulfilments/${part._id}/return`, customer, { reasonType: "Damaged product", reason: "Torn", unused: true, videoId: `sahanvi/returns/${part._id}/opening` });
const refund = (part) => post(`/api/admin/fulfilments/${part._id}/refund`, admin);

test("returns are accepted for one day, block withdrawal, and are refunded in full once", async () => {
  const seller = await makeSeller();
  const late = await delivered(seller);
  assert.equal((await askReturn(late)).status, 409, "too late");
  await withdraw(seller);
  h.route.transfers.length = 0;

  const part = await delivered(seller, false);
  assert.equal((await askReturn(part)).status, 201);
  const { returnRequest, refund: due } = await reload(part);
  assert.equal(Math.round((due.dueBy - returnRequest.requestedAt) / 86400000), 7);
  await closeReturns(part);
  assert.equal((await withdraw(seller)).status, 409);
  assert.equal((await refund(part)).status, 409, "not approved yet");
  await post(`/api/admin/fulfilments/${part._id}/return`, admin, { decision: "approved" });
  const results = await Promise.all([refund(part), refund(part)]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  assert.equal(h.route.refunds.length, 1);
  assert.equal(h.route.refunds[0].amount, 2100000);
  assert.ok((await reload(part)).refund.refundedAt);
  assert.equal((await withdraw(seller)).status, 409);
  assert.equal(h.route.transfers.length, 0);
});

test("a refund that timed out is checked, not sent twice; a refused one can be retried", async () => {
  const seller = await makeSeller();
  for (const mode of ["timeout", "refused"]) {
    h.route.refunds.length = 0;
    h.route.mode = "processed";
    const part = await delivered(seller, false);
    await askReturn(part);
    await post(`/api/admin/fulfilments/${part._id}/return`, admin, { decision: "approved" });
    h.route.mode = mode;
    await refund(part);
    h.route.mode = "processed";
    if (mode === "timeout") {
      assert.equal((await refund(part)).status, 409);
      await makeOld(part);
      await checkRefunds();
    } else {
      assert.equal((await refund(part)).status, 200);
    }
    assert.equal((await reload(part)).refund.state, "done");
    assert.equal(h.route.refunds.length, 1);
  }
});

test("sellers cannot set their own Razorpay account, refund, or withdraw for others", async () => {
  const seller = await makeSeller({ route: false });
  await app.call("PUT", "/api/vendors/me", { token: seller.token, body: { ...h.shop, routeAccountId: "acc_ATTACKER123456" } });
  assert.equal((await app.call("GET", "/api/vendors/me", { token: seller.token })).data.routeAccountId, "");
  assert.equal((await patchSeller(seller, { routeAccountId: "nonsense" })).status, 400);
  const part = await delivered(await makeSeller());
  assert.equal((await withdraw(seller)).status, 409);
  assert.equal((await post(`/api/admin/fulfilments/${part._id}/refund`, seller)).status, 401);
  assert.equal((await withdraw(customer)).status, 403);
});
