const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");
const Fulfilment = require("../src/models/Fulfilment");
const { giveLabels } = require("../src/services/labels");

let app, admin, customer;
before(async () => {
  app = await h.start();
  admin = await h.makeUser("admin");
  customer = await h.makeUser();
});
after(() => app.stop());
const get = (path, who) => app.call("GET", path, { token: who.token });

test("every parcel gets its own short label number, once", async () => {
  const seller = await h.makeVendor(app.call, admin);
  const theirs = await h.makeLiveSaree(app.call, admin, seller);
  const ours = await h.makeOwnSaree();
  const { checkout } = await h.buy(app.call, customer, [theirs.code, ours.code]);
  const labels = (await Fulfilment.find()).map((part) => part.labelNumber).sort();
  assert.deepEqual(labels, ["SH10001", "SH10002"], "one for each parcel of the order");

  await app.call("POST", "/api/payments/verify", { token: customer.token, body: h.signedPayment(checkout.order.id) });
  await giveLabels();
  assert.deepEqual((await Fulfilment.find()).map((part) => part.labelNumber).sort(), labels, "paying twice changes nothing");

  const seen = { admin: (await get("/api/admin/orders", admin)).data[0].fulfilments, customer: (await get("/api/payments/orders", customer)).data[0].fulfilments, seller: (await get("/api/vendors/me/orders", seller)).data };
  for (const parts of Object.values(seen)) assert.ok(parts.every((part) => /^SH\d{5}$/.test(part.labelNumber)));
  assert.equal(seen.seller.length, 1);
  assert.equal(seen.admin.find((part) => part.vendor).vendor.pickupAddress.city, "Gadwal");
  assert.equal(seen.customer.find((part) => part.vendor).vendor.pickupAddress, undefined, "a buyer does not see the seller's address");
});

test("orders paid at the same moment never share a number", async () => {
  const sarees = await Promise.all([1, 2, 3, 4, 5].map(() => h.makeOwnSaree()));
  await Promise.all(sarees.map((saree) => h.buy(app.call, customer, [saree.code])));
  const labels = (await Fulfilment.find()).map((part) => part.labelNumber);
  assert.equal(labels.length, 7);
  assert.equal(new Set(labels).size, 7);
});

test("older orders are given a number too", async () => {
  await Fulfilment.updateMany({}, { $unset: { labelNumber: 1 } });
  await Promise.all([giveLabels(), giveLabels()]);
  const labels = (await Fulfilment.find()).map((part) => part.labelNumber);
  assert.ok(labels.every(Boolean));
  assert.equal(new Set(labels).size, labels.length);
});
