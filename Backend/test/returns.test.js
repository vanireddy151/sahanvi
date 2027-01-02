const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");
const Fulfilment = require("../src/models/Fulfilment");

let app;
let admin;
let customer;
before(async () => {
  app = await h.start();
  admin = await h.makeUser("admin");
  customer = await h.makeUser();
});
after(() => app.stop());

const post = (path, who, body) => app.call("POST", path, { token: who.token, body });
async function deliveredParcel() {
  const saree = await h.makeOwnSaree();
  await h.buy(app.call, customer, [saree.code]);
  const part = await Fulfilment.findOne({ "items.code": saree.code });
  await post(`/api/admin/fulfilments/${part._id}/dispatch`, admin, { courierName: "DTDC", trackingNumber: "D1" });
  await post(`/api/payments/fulfilments/${part._id}/received`, customer);
  return part;
}
const videoOf = (part, name = "opening") => `sahanvi/returns/${part._id}/${name}`;
const ask = (part, body, who = customer) => post(`/api/payments/fulfilments/${part._id}/return`, who, { reasonType: "Damaged product", reason: "Torn", unused: true, videoId: videoOf(part), ...body });

test("a return needs the opening video and an unused saree", async () => {
  const part = await deliveredParcel();
  const other = await deliveredParcel();
  assert.match((await ask(part, { videoId: "" })).data.message, /cannot accept a return without it/);
  assert.match((await ask(part, { unused: false })).data.message, /not been used or draped/);
  assert.equal((await ask(part, { videoId: videoOf(other) })).status, 400, "another parcel's video");
  assert.equal((await ask(part, { videoId: videoOf(part, "missing") })).status, 400, "a video that never arrived");
  assert.equal((await Fulfilment.findById(part._id)).returnRequest.status, "");

  assert.equal((await ask(part)).status, 201);
  assert.equal((await Fulfilment.findById(part._id)).returnRequest.video.id, videoOf(part));
  assert.equal((await ask(part)).status, 409, "asked once only");
});

test("only the buyer can send a video, and only while returns are open", async () => {
  const part = await deliveredParcel();
  const path = `/api/payments/fulfilments/${part._id}/return-video`;
  assert.equal((await post(path, await h.makeUser())).status, 404);
  const { data } = await post(path, customer);
  assert.match(data.url, /^https:\/\/api\.cloudinary\.com\/v1_1\/demo\/video\/upload$/);
  assert.ok(data.fields.public_id.startsWith(`sahanvi/returns/${part._id}/`));
  assert.equal(data.fields.type, "authenticated", "the video is private");
  assert.ok(data.fields.signature);
  assert.ok(!JSON.stringify(data).includes("secret"));

  await Fulfilment.updateOne({ _id: part._id }, { returnUntil: new Date(Date.now() - 1000) });
  assert.equal((await post(path, customer)).status, 409);
  assert.equal((await ask(part)).status, 409);
});

test("only an admin can watch the video", async () => {
  const part = await deliveredParcel();
  const watch = (who) => app.call("GET", `/api/admin/fulfilments/${part._id}/return-video`, { token: who.token });
  assert.equal((await watch(admin)).status, 404);
  await ask(part);
  assert.match((await watch(admin)).data.url, /opening/);
  assert.equal((await watch(customer)).status, 401);
});
