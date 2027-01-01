const cloudinary = require("../utils/cloudinary");
const { seal } = require("../utils/secretBox");
const { KINDS, parsePrice } = require("./sarees");
const { fail, text } = require("../utils/http");

const BUSINESS_TYPES = ["Individual weaver", "Family business", "Shop or proprietorship", "Partnership", "Company", "Cooperative society", "Self-help group"];
const SOURCES = ["We weave the sarees ourselves", "We buy from weavers", "Both"];
const MONTHLY = ["Up to 10", "11 to 50", "51 to 200", "More than 200"];

const folderFor = (user) => `sahanvi/applications/${user._id}`;
const mobile = (value) => text(value, 20).replace(/[\s-]/g, "").replace(/^\+?91(?=\d{10}$)/, "");

function readProfile(body) {
  const pickup = body.pickupAddress || {};
  const fields = {
    shopName: text(body.shopName, 80),
    contactName: text(body.contactName, 80),
    phone: mobile(body.phone),
    craft: text(body.craft, 120),
    about: text(body.about, 800),
    gstin: text(body.gstin, 15).toUpperCase(),
    pickupAddress: { line: text(pickup.line, 240), city: text(pickup.city, 80), state: text(pickup.state, 80), pincode: text(pickup.pincode, 6) }
  };
  if (!fields.shopName || !fields.contactName) fail(400, "Please enter your shop name and contact name.");
  if (!/^[6-9]\d{9}$/.test(fields.phone)) fail(400, "Please enter a 10-digit mobile number.");
  if (!fields.pickupAddress.line || !fields.pickupAddress.city || !fields.pickupAddress.state) fail(400, "Please complete the pickup address.");
  if (!/^[1-9]\d{5}$/.test(fields.pickupAddress.pincode)) fail(400, "Please enter a 6-digit PIN code.");
  if (fields.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[\dA-Z]$/.test(fields.gstin)) fail(400, "Please check the GSTIN, or leave it empty.");
  return fields;
}

function readBank(body = {}) {
  const accountHolder = text(body.accountHolder, 100);
  const accountNumber = text(body.accountNumber, 30).replace(/\s/g, "");
  const ifsc = text(body.ifsc, 11).toUpperCase();
  if (!accountHolder) fail(400, "Please enter the account holder's name.");
  if (!/^\d{9,18}$/.test(accountNumber)) fail(400, "Please check the account number.");
  if (body.confirmAccountNumber !== undefined && text(body.confirmAccountNumber, 30).replace(/\s/g, "") !== accountNumber) fail(400, "The two account numbers do not match.");
  if (!/^[A-Z]{4}0[A-Z\d]{6}$/.test(ifsc)) fail(400, "Please check the IFSC code.");
  // Any change must be verified again before money can go to the new account.
  return { accountHolder, accountNumberEnc: seal(accountNumber), last4: accountNumber.slice(-4), ifsc, verified: false, updatedAt: new Date() };
}

// A GSTIN has the holder's PAN inside it, in characters 3 to 12.
function checkGstMatchesPan(gstin, pan) {
  if (gstin && gstin.slice(2, 12) !== pan) fail(400, "The GSTIN does not match the PAN. Please check both numbers.");
}

const pick = (options, value, message) => (options.includes(value) ? value : fail(400, message));

function readDocument(value, user, message) {
  const id = text(value?.id, 200);
  // Only files this person uploaded, so nobody can point at someone else's.
  if (!id.startsWith(`${folderFor(user)}/`)) fail(400, message);
  return { id, format: text(value.format, 10) || "jpg" };
}

function readApplication(body, user) {
  const pan = text(body.pan, 10).toUpperCase();
  const samplePhotos = (Array.isArray(body.samplePhotos) ? body.samplePhotos : []).slice(0, 4).map((url) => text(url, 500));
  const years = Number(body.years);
  const sareeTypes = (Array.isArray(body.sareeTypes) ? body.sareeTypes : []).slice(0, 30).map((type) => text(type, 60)).filter(Boolean);

  const kinds = KINDS.filter((kind) => Array.isArray(body.kinds) && body.kinds.includes(kind));

  if (!kinds.length) fail(400, "We sell only handloom and premium fancy sarees. Please choose what you have.");
  if (!sareeTypes.length) fail(400, "Please choose the sarees you sell.");
  if (body.years === "" || !Number.isInteger(years) || years < 0 || years > 100) fail(400, "Please enter your years of experience.");
  if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) fail(400, "Please check the PAN number.");
  if (!text(body.panName, 100)) fail(400, "Please enter the name on the PAN card.");
  if (!samplePhotos.length || !samplePhotos.every((url) => url.startsWith("https://") && url.includes(`${folderFor(user)}/`))) fail(400, "Please add at least one photo of your sarees.");
  if (body.agreed !== true) fail(400, "Please confirm that your details are correct.");
  const lowestPrice = parsePrice(body.lowestPrice);
  const highestPrice = parsePrice(body.highestPrice);
  if (highestPrice < lowestPrice) fail(400, "The highest price must be more than the lowest price.");
  const link = text(body.link, 200);
  if (link && !/^https?:\/\//i.test(link)) fail(400, "Please enter the full link, starting with https://");

  const profile = readProfile(body);
  checkGstMatchesPan(profile.gstin, pan);
  return {
    ...profile,
    bank: readBank({ confirmAccountNumber: "", ...body.bank }),
    application: {
      businessType: pick(BUSINESS_TYPES, body.businessType, "Please choose your type of business."),
      source: pick(SOURCES, body.source, "Please tell us where your sarees come from."),
      monthlyStock: pick(MONTHLY, body.monthlyStock, "Please choose how many sarees you can supply."),
      years,
      kinds,
      sareeTypes,
      lowestPrice,
      highestPrice,
      weaverCard: text(body.weaverCard, 60),
      markNumber: text(body.markNumber, 60),
      link,
      samplePhotos,
      panName: text(body.panName, 100),
      panEnc: seal(pan),
      panLast4: pan.slice(-4),
      panCard: readDocument(body.panCard, user, "Please add a photo of the PAN card."),
      bankProof: readDocument(body.bankProof, user, "Please add a photo of a cancelled cheque or passbook."),
      submittedAt: new Date(),
      agreedAt: new Date()
    }
  };
}

const documentLink = (document) =>
  document?.id
    ? cloudinary.utils.private_download_url(document.id, document.format, { type: "authenticated", expires_at: Math.floor(Date.now() / 1000) + 10 * 60 })
    : "";

module.exports = { folderFor, readProfile, readBank, readApplication, checkGstMatchesPan, documentLink };
