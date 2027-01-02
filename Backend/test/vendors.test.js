const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");
const Saree = require("../src/models/Saree");
const Vendor = require("../src/models/Vendor");
const Fulfilment = require("../src/models/Fulfilment");

let app, admin, customer, a, b;
before(async () => {
  app = await h.start();
  admin = await h.makeUser("admin");
  customer = await h.makeUser();
  a = await h.makeVendor(app.call, admin);
  b = await h.makeVendor(app.call, admin, { shopName: "Ikat House" });
});
after(() => app.stop());

const post = (path, who, body) => app.call("POST", path, { token: who.token, body });
const bank = { accountHolder: "Lakshmi", accountNumber: "123456789012", ifsc: "SBIN0001234" };

async function dispatched(seller) {
  const saree = await h.makeLiveSaree(app.call, admin, seller);
  await h.buy(app.call, customer, [saree.code]);
  const part = await Fulfilment.findOne({ "items.code": saree.code });
  await post(`/api/vendors/me/orders/${part._id}/dispatch`, seller, { courierName: "DTDC", trackingNumber: "T1" });
  return part;
}

test("a new seller must be approved before listing, and each listing is reviewed", async () => {
  const account = await h.makeUser();
  await post("/api/vendors/apply", account, h.applicationFor(account.user));
  assert.equal((await post("/api/vendors/me/sarees", account, h.listing)).status, 403);

  const { data: saree } = await post("/api/vendors/me/sarees", a, { ...h.listing, reviewStatus: "approved", vendor: b.vendor._id });
  assert.equal(saree.reviewStatus, "pending");
  assert.equal(saree.vendor, a.vendor._id);
  const listed = async () => (await app.call("GET", "/api/sarees")).data.find((item) => item.code === saree.code);
  assert.equal(await listed(), undefined);
  assert.equal((await app.call("GET", `/api/sarees/code/${saree.code}`)).status, 404);
  await app.call("PATCH", `/api/admin/sarees/${saree._id}`, { token: admin.token, body: { reviewStatus: "approved" } });
  const live = await listed();
  assert.equal(live.seller.name, "Gadwal Weavers");
  assert.equal(live.vendor, undefined);
});

test("only handloom or premium fancy sarees can be listed", async () => {
  for (const kind of [undefined, "", "Printed"]) assert.equal((await post("/api/vendors/me/sarees", a, { ...h.listing, kind })).status, 400);
  assert.equal((await post("/api/vendors/me/sarees", a, { ...h.listing, kind: "Premium fancy" })).data.kind, "Premium fancy");
});

test("applying cannot set status or commission", async () => {
  const account = await h.makeUser();
  const { data } = await post("/api/vendors/apply", account, { ...h.applicationFor(account.user), status: "approved", checks: ["phone"], commissionBands: [{ upTo: null, rate: 0 }] });
  assert.equal(data.status, "pending");
  assert.deepEqual(data.commissionBands, []);
});

test("sellers cannot touch each other's sarees or orders", async () => {
  const saree = await h.makeLiveSaree(app.call, admin, a);
  assert.equal((await app.call("PATCH", `/api/vendors/me/sarees/${saree._id}`, { token: b.token, body: { price: 1 } })).status, 404);
  assert.equal((await app.call("PUT", `/api/vendors/me/sarees/${saree._id}`, { token: b.token, body: h.listing })).status, 404);
  await h.buy(app.call, customer, [saree.code]);
  const part = await Fulfilment.findOne({ "items.code": saree.code });
  assert.equal((await post(`/api/vendors/me/orders/${part._id}/dispatch`, b, { courierName: "X", trackingNumber: "Y" })).status, 404);
  const theirs = await app.call("GET", "/api/vendors/me/orders", { token: b.token });
  assert.ok(!theirs.data.some((item) => item._id === String(part._id)));
});

test("changing wording sends a saree back to review; price and stock do not", async () => {
  const saree = await h.makeLiveSaree(app.call, admin, a);
  await app.call("PATCH", `/api/vendors/me/sarees/${saree._id}`, { token: a.token, body: { price: 12000, stock: 3 } });
  assert.equal((await Saree.findById(saree._id)).reviewStatus, "approved");
  await app.call("PUT", `/api/vendors/me/sarees/${saree._id}`, { token: a.token, body: { ...h.listing, name: "New name" } });
  assert.equal((await Saree.findById(saree._id)).reviewStatus, "pending");
});

test("admin routes refuse customers and sellers", async () => {
  for (const who of [customer, a]) {
    for (const path of ["/api/admin/vendors", "/api/admin/orders", "/api/admin/sarees", "/api/inquiries"]) {
      assert.equal((await app.call("GET", path, { token: who.token })).status, 401);
    }
    assert.equal((await app.call("GET", `/api/admin/vendors/${a.vendor._id}/bank`, { token: who.token })).status, 401);
  }
});

test("account numbers are encrypted, hidden, and re-verified after a change", async () => {
  const saved = await app.call("PUT", "/api/vendors/me/bank", { token: a.token, body: bank });
  assert.equal(saved.data.bank.last4, "9012");
  assert.ok(!JSON.stringify(saved.data).includes(bank.accountNumber));
  assert.equal(saved.data.bank.accountNumberEnc, undefined);
  const stored = await Vendor.findById(a.vendor._id).select("+bank.accountNumberEnc").lean();
  assert.ok(!JSON.stringify(stored).includes(bank.accountNumber));

  const seen = (await app.call("GET", `/api/admin/vendors/${a.vendor._id}/bank`, { token: admin.token })).data;
  assert.equal(seen.accountNumber, bank.accountNumber);
  await app.call("PUT", "/api/vendors/me/bank", { token: a.token, body: { ...bank, accountNumber: "999999999999" } });
  assert.equal((await post(`/api/admin/vendors/${a.vendor._id}/bank/verify`, admin, { updatedAt: seen.updatedAt })).status, 409);
  assert.equal((await Vendor.findById(a.vendor._id)).bank.verified, false);
});

test("a payout needs delivery, the return window, and a verified account, and happens once", async () => {
  const part = await dispatched(b);
  const pay = () => post(`/api/admin/fulfilments/${part._id}/payout`, admin, { reference: "UTR1" });
  await app.call("PUT", "/api/vendors/me/bank", { token: b.token, body: bank });
  assert.equal((await pay()).status, 409, "not verified or delivered");
  await h.verifyBank(app.call, admin, b.vendor._id);
  assert.equal((await pay()).status, 409, "not delivered");

  assert.equal((await post(`/api/payments/fulfilments/${part._id}/received`, a)).status, 404, "a seller cannot confirm");
  assert.equal((await post(`/api/payments/fulfilments/${part._id}/received`, customer)).status, 200);
  assert.equal((await pay()).status, 409, "return window open");

  await Fulfilment.updateOne({ _id: part._id }, { "payout.releaseAt": new Date(Date.now() - 1000) });
  const results = await Promise.all([pay(), pay(), pay()]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409, 409]);
});

test("an open or approved return blocks the payout", async () => {
  const part = await dispatched(b);
  await post(`/api/payments/fulfilments/${part._id}/received`, customer);
  const ask = () => post(`/api/payments/fulfilments/${part._id}/return`, customer, { reasonType: "Damaged product", reason: "Torn", unused: true, videoId: `sahanvi/returns/${part._id}/opening` });
  assert.equal((await ask()).status, 201);
  assert.equal((await ask()).status, 409);
  await Fulfilment.updateOne({ _id: part._id }, { "payout.releaseAt": new Date(Date.now() - 1000) });
  const pay = () => post(`/api/admin/fulfilments/${part._id}/payout`, admin, { reference: "UTR2" });
  assert.equal((await pay()).status, 409);
  await post(`/api/admin/fulfilments/${part._id}/return`, admin, { decision: "approved" });
  assert.equal((await pay()).status, 409);
});

test("suspending a seller removes their sarees and blocks new ones", async () => {
  const seller = await h.makeVendor(app.call, admin);
  const saree = await h.makeLiveSaree(app.call, admin, seller);
  await app.call("PATCH", `/api/admin/vendors/${seller.vendor._id}`, { token: admin.token, body: { status: "suspended" } });
  assert.ok(!(await app.call("GET", "/api/sarees")).data.some((item) => item.code === saree.code));
  assert.equal((await post("/api/vendors/me/sarees", seller, h.listing)).status, 403);
});

test("customers see only their own orders, without seller earnings", async () => {
  const mine = await app.call("GET", "/api/payments/orders", { token: customer.token });
  assert.ok(mine.data.length);
  assert.ok(!JSON.stringify(mine.data).includes("vendorAmount"));
  const other = await app.call("GET", "/api/payments/orders?email=customer2@example.com", { token: (await h.makeUser()).token });
  assert.deepEqual(other.data, []);
  assert.equal((await app.call("GET", "/api/payments/orders?email=a@b.c")).status, 401);
});
