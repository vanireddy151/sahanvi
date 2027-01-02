const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");
const { MOST_A_DAY } = require("../src/services/styled");

const real = (name) => `https://res.cloudinary.com/demo/image/upload/${name}.jpg`;
let app, admin, seller;
before(async () => {
  h.uploads.photo = real("made");
  app = await h.start();
  admin = await h.makeUser("admin");
  seller = await h.makeVendor(app.call, admin);
});
after(() => app.stop());
beforeEach(() => {
  process.env.GEMINI_API_KEY = "key";
  Object.assign(h.google, { next: "completed", down: false });
});
const body = { scene: "model", imageUrl: real("whole"), borderImageUrl: real("border"), palluImageUrl: "https://example.com/x.jpg", type: "Banaras Silks", colour: "Blue", border: ["Contrast Border"] };
const make = (who = seller, changes = {}, path = "/api/vendors/me/styled-photo") => app.call("POST", path, { token: who.token, body: { ...body, ...changes } });

test("a styled photo is made from the saree's own photos and details", async () => {
  const { status, data } = await make();
  assert.equal(status, 201);
  assert.match(data.url, /sahanvi\/styled\//);
  const sent = h.google.jobs.at(-1);
  const [words, ...photos] = sent.input.map((part) => part.text || Buffer.from(part.data, "base64").toString());
  assert.match(words, /exact colours/);
  assert.match(words, /Main colour: Blue/);
  assert.match(words, /Border: Contrast Border/);
  assert.equal(photos.length, 2, "only photos from our own store");
  assert.match(photos[0], /whole/);
  assert.equal(sent.store, false);
  assert.equal((await make(admin, {}, "/api/sarees/styled-photo")).status, 201);
});

test("it needs the real photo, a known style, the key and an approved seller", async () => {
  assert.equal((await make(seller, { imageUrl: "" })).status, 400);
  assert.equal((await make(seller, { scene: "beach" })).status, 400);
  assert.equal((await make(await h.makeUser())).status, 403);
  assert.equal((await make(seller, {}, "/api/sarees/styled-photo")).status, 401);
  process.env.GEMINI_API_KEY = "";
  assert.equal((await make()).status, 503);
});

test("each seller has a daily limit, and failures are not counted", async () => {
  const other = await h.makeVendor(app.call, admin);
  h.google.next = "internal";
  assert.equal((await make(other)).status, 502);
  h.google.next = "completed";
  const replies = await Promise.all(Array.from({ length: MOST_A_DAY.seller + 2 }, () => make(other)));
  assert.equal(replies.filter((reply) => reply.status === 201).length, MOST_A_DAY.seller);
  assert.equal(replies.filter((reply) => reply.status === 429).length, 2);
});

test("a styled photo is kept apart from the real ones", async () => {
  const { url } = (await make(admin, {}, "/api/sarees/styled-photo")).data;
  const save = (changes) => app.call("POST", "/api/vendors/me/sarees", { token: seller.token, body: { ...h.listing, imageUrl: real("whole"), ...changes } });
  assert.match((await save({ imageUrl: url })).data.message, /real photo/);
  const { status, data } = await save({ styledImages: [url, url, real("whole"), "https://example.com/fake.jpg"] });
  assert.equal(status, 201);
  assert.deepEqual(data.styledImages, [url]);
  await app.call("PATCH", `/api/admin/sarees/${data._id}`, { token: admin.token, body: { reviewStatus: "approved" } });
  const shown = (await app.call("GET", "/api/sarees")).data.find((saree) => saree._id === data._id);
  assert.deepEqual(shown.styledImages, [url], "buyers can tell which one is made by AI");
});
