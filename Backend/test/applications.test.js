const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");
const Vendor = require("../src/models/Vendor");

let app, admin;
before(async () => {
  app = await h.start();
  admin = await h.makeUser("admin");
});
after(() => app.stop());

const ALL = ["phone", "identity", "address", "craft"];
const apply = (who, overrides) => app.call("POST", "/api/vendors/apply", { token: who.token, body: h.applicationFor(who.user, overrides) });
const review = (id, body, who = admin) => app.call("PATCH", `/api/admin/vendors/${id}`, { token: who.token, body });
const me = (who) => app.call("GET", "/api/vendors/me", { token: who.token });

test("an incomplete or wrong application is refused with a reason", async () => {
  const who = await h.makeUser();
  const other = await h.makeUser();
  const bank = h.applicationFor(who.user).bank;
  const wrong = [
    { shopName: "" }, { phone: "123" }, { businessType: "Other" }, { source: "" }, { years: "" }, { sareeTypes: [] }, { kinds: [] }, { kinds: ["Machine printed"] }, { lowestPrice: "" }, { lowestPrice: 9000, highestPrice: 8000 }, { monthlyStock: "" },
    { pan: "ABC" }, { panName: "" }, { gstin: "36ZZZZZ1234F1Z5" }, { samplePhotos: [] }, { samplePhotos: ["https://evil.example/x.jpg"] },
    { panCard: undefined }, { bankProof: { id: `sahanvi/applications/${other.user._id}/bank` } }, { link: "javascript:alert(1)" }, { agreed: false },
    { bank: { ...bank, confirmAccountNumber: "999999999999" } }, { bank: { ...bank, confirmAccountNumber: undefined } }, { bank: undefined }
  ];
  for (const overrides of wrong) assert.equal((await apply(who, overrides)).status, 400, JSON.stringify(overrides));
  assert.equal(await Vendor.countDocuments({ user: who.user._id }), 0);
  assert.equal((await apply(who, { gstin: "36ABCDE1234F1Z5" })).status, 201);
  assert.equal((await apply(who)).status, 409, "only once");
});

test("PAN and documents are private: encrypted, hidden from lists, and shown only to the admin", async () => {
  const who = await h.makeUser();
  const { data } = await apply(who);
  const list = await app.call("GET", "/api/admin/vendors", { token: admin.token });
  const stored = await Vendor.findById(data._id).select("+application.panEnc").lean();
  // A GSTIN contains the PAN, so look only at this seller, who gave none.
  const listed = list.data.find((item) => item._id === data._id);
  for (const place of [data, (await me(who)).data, listed, stored]) assert.ok(!JSON.stringify(place).includes("ABCDE1234F"));
  assert.ok(!JSON.stringify([data, list.data]).includes(`${who.user._id}/pan`));
  const seen = await app.call("GET", `/api/admin/vendors/${data._id}/bank`, { token: admin.token });
  assert.equal(seen.data.pan, "ABCDE1234F");
  assert.match(seen.data.panCard, /private=/);
  assert.equal((await app.call("GET", `/api/admin/vendors/${data._id}/bank`, { token: who.token })).status, 401);
});

test("approval needs every check and a verified bank account", async () => {
  const who = await h.makeUser();
  const { data } = await apply(who);
  assert.equal((await review(data._id, { status: "approved" })).status, 409);
  assert.equal((await review(data._id, { status: "approved", checks: ALL })).status, 409, "bank not verified");
  await h.verifyBank(app.call, admin, data._id);
  assert.equal((await review(data._id, { status: "approved", checks: ALL.slice(1) })).status, 409);
  assert.equal((await review(data._id, { checks: ["made-up"] })).status, 400);
  assert.equal((await review(data._id, { status: "approved", checks: ALL }, who)).status, 401);
  assert.equal((await me(who)).data.status, "pending");
  assert.equal((await review(data._id, { status: "approved", checks: ALL })).status, 200);
  assert.equal((await me(who)).data.status, "approved");
});

test("a rejected seller sees the reason, corrects the form and is checked afresh", async () => {
  const who = await h.makeUser();
  const { data } = await apply(who);
  assert.equal((await review(data._id, { status: "rejected" })).status, 400, "a reason is needed");
  await review(data._id, { checks: ALL });
  await review(data._id, { status: "rejected", statusNote: "PAN photo is blurred" });
  assert.equal((await me(who)).data.statusNote, "PAN photo is blurred");
  assert.equal((await apply(who, { shopName: "Corrected name" })).status, 201);
  const again = (await me(who)).data;
  assert.deepEqual([again._id, again.status, again.shopName, again.checks, again.bank.verified], [data._id, "pending", "Corrected name", [], false]);
});
