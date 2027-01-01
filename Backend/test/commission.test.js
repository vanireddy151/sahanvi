const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");
const Fulfilment = require("../src/models/Fulfilment");

let app, admin, customer;
before(async () => {
  app = await h.start();
  admin = await h.makeUser("admin");
  customer = await h.makeUser();
});
after(() => app.stop());

async function sell(seller, prices) {
  const codes = [];
  for (const price of prices) codes.push((await h.makeLiveSaree(app.call, admin, seller, { price })).code);
  await h.buy(app.call, customer, codes);
  const part = await Fulfilment.findOne({ "items.code": codes[0] }).lean();
  return { ...part, rates: codes.map((code) => part.items.find((item) => item.code === code).commissionRate) };
}
const setSeller = (seller, commissionBands) => app.call("PATCH", `/api/admin/vendors/${seller.vendor._id}`, { token: admin.token, body: { commissionBands } });
const setStandard = (bands, who = admin) => app.call("PUT", "/api/admin/commission", { token: who.token, body: { bands } });

test("each saree is charged by its own price, including at the exact limits", async () => {
  const seller = await h.makeVendor(app.call, admin);
  const part = await sell(seller, [10000, 10001, 50000, 50001, 100000, 100001]);
  assert.deepEqual(part.rates, [10, 5, 5, 4, 4, 4]);
  assert.equal(part.commission, 1000 + 500 + 2500 + 2000 + 4000 + 4000);
  assert.equal(part.vendorAmount, part.subtotal - part.commission + part.gst);
});

test("a seller can have their own commission, and go back to the standard", async () => {
  const seller = await h.makeVendor(app.call, admin);
  const other = await h.makeVendor(app.call, admin);
  assert.equal((await setSeller(seller, [{ upTo: 20000, rate: 7.5 }, { rate: 3 }])).status, 200);
  assert.deepEqual((await sell(seller, [20000, 30000])).rates, [7.5, 3]);
  assert.deepEqual((await sell(other, [20000])).rates, [5]);
  await setSeller(seller, []);
  assert.deepEqual((await sell(seller, [20000])).rates, [5]);
});

test("changing the standard affects new orders only", async () => {
  const seller = await h.makeVendor(app.call, admin);
  const before = await sell(seller, [8000]);
  assert.equal((await setStandard([{ upTo: 10000, rate: 12 }, { rate: 6 }])).status, 200);
  assert.deepEqual((await sell(seller, [8000])).rates, [12]);
  assert.equal((await Fulfilment.findById(before._id)).commission, 800);
  const me = await app.call("GET", "/api/vendors/me", { token: seller.token });
  assert.equal(me.data.commissionBands[0].rate, 12);
});

test("invalid bands and non-admins are refused", async () => {
  const seller = await h.makeVendor(app.call, admin);
  for (const bands of [[], "x", [{ rate: 91 }], [{ rate: "" }], [{ upTo: 500, rate: 5 }, { upTo: 400, rate: 5 }, { rate: 1 }], [{ upTo: "", rate: 5 }, { rate: 1 }]]) {
    assert.equal((await setStandard(bands)).status, 400, JSON.stringify(bands));
  }
  assert.equal((await setStandard([{ rate: 0 }], seller)).status, 401);
});

test("customers never see the commission", async () => {
  const mine = await app.call("GET", "/api/payments/orders", { token: customer.token });
  assert.ok(mine.data.length);
  assert.ok(!/commission/i.test(JSON.stringify(mine.data)));
});
