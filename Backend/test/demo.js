// A throwaway shop for trying the site on this computer: npm run demo
// It never touches the real database, Razorpay, Cloudinary or email.
const h = require("./helpers");
const Saree = require("../src/models/Saree");
const User = require("../src/models/User");
const Fulfilment = require("../src/models/Fulfilment");

const PORT = Number(process.env.DEMO_PORT || 5055);
const photo = (name) => `https://res.cloudinary.com/djgftgg1d/image/upload/${name}`;
const pink = photo("v1780300399/sahanvi-banner-person_cesgfp.jpg");
const silver = photo("v1780300400/sahanvi-banner-person-2_ajfxna.jpg");

h.uploads.photo = silver;
Object.assign(process.env, { GEMINI_API_KEY: "demo", TRYON_PRICE: "49" });

async function main() {
  const app = await h.start(PORT);
  const admin = await h.makeUser("admin");
  const customer = await h.makeUser();
  const seller = await h.makeVendor(app.call, admin, { shopName: "Gadwal Weavers Collective" });
  const second = await h.makeVendor(app.call, admin, { shopName: "Bhoodan Ikat House", craft: "Pochampally ikat", pickupAddress: { line: "4 Weavers Colony", city: "Bhoodan Pochampally", state: "Telangana", pincode: "508284" } });
  const newcomer = await h.makeUser();
  const applicant = await h.makeUser();
  await app.call("POST", "/api/vendors/apply", { token: applicant.token, body: h.applicationFor(applicant.user, { shopName: "Sri Lakshmi Handlooms", contactName: "Padma", panName: "Padma Devi", weaverCard: "TS-GDW-04512", about: "Three looms at home, run by my mother and two sisters." }) });
  await User.updateOne({ _id: admin.user._id }, { email: "admin@demo.test" });
  await User.updateOne({ _id: customer.user._id }, { email: "customer@demo.test", name: "Asha Rao", phone: "9876500000" });
  await User.updateOne({ _id: seller.user._id }, { email: "seller@demo.test" });
  await User.updateOne({ _id: newcomer.user._id }, { email: "newseller@demo.test", name: "Ramesh" });

  const stock = [
    [seller, { name: "Silver Gadwal silk with peacock border", price: 18950, colour: "Grey", imageUrl: silver, occasion: "Wedding", material: ["Soft Silk Tissue"], border: ["Contrast Border"] }],
    [seller, { name: "Rose Gadwal pattu", price: 21020, colour: "Pink", imageUrl: pink, occasion: "Festive", stock: 3 }],
    [second, { name: "Pochampally ikat in rose", type: "Pochampally", price: 9400, colour: "Pink", imageUrl: pink, occasion: "Everyday", weave: ["Ikat"] }],
    [second, { kind: "Premium fancy", name: "Double ikat silk", type: "Pochampally", price: 34500, colour: "Grey", imageUrl: silver, occasion: "Wedding", weave: ["Ikat"] }]
  ];
  const live = [];
  for (const [who, saree] of stock) live.push(await h.makeLiveSaree(app.call, admin, who, saree));
  await h.makeOwnSaree({ name: "Kanjivaram bridal silk", type: "Kanjivaram Silks", code: "SK00002", price: 42500, colour: "Pink", imageUrl: pink, occasion: "Bridal" });
  await app.call("POST", "/api/vendors/me/sarees", { token: seller.token, body: { ...h.listing, name: "Waiting for your approval", imageUrl: silver } });
  await app.call("PUT", "/api/vendors/me/bank", { token: seller.token, body: { accountHolder: "Lakshmi", accountNumber: "123456789012", ifsc: "SBIN0001234" } });

  // One finished order, ready for a payout.
  await h.buy(app.call, customer, [live[1].code]);
  const part = await Fulfilment.findOne({ "items.code": live[1].code });
  await app.call("POST", `/api/vendors/me/orders/${part._id}/dispatch`, { token: seller.token, body: { courierName: "DTDC", trackingNumber: "D1234567" } });
  await app.call("POST", `/api/payments/fulfilments/${part._id}/received`, { token: customer.token });

  await Fulfilment.updateOne({ _id: part._id }, { "payout.releaseAt": new Date(), returnUntil: new Date() });
  const seen = (await app.call("GET", `/api/admin/vendors/${seller.vendor._id}/bank`, { token: admin.token })).data;
  await app.call("POST", `/api/admin/vendors/${seller.vendor._id}/bank/verify`, { token: admin.token, body: { updatedAt: seen.updatedAt } });

  console.log(`Demo API on http://localhost:${PORT} with ${await Saree.countDocuments()} sarees.
Sign in with password1 as admin@demo.test, seller@demo.test, newseller@demo.test or customer@demo.test`);
  return app;
}

if (require.main === module) main().catch((error) => { console.error(error); process.exit(1); });
module.exports = { main };
