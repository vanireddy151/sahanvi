const cloudinary = require("../utils/cloudinary");
const { fail, text } = require("../utils/http");

const LISTS = ["material", "design", "border", "blouse", "zariColour", "weave", "palluColour"];
// Sahanvi sells nothing else, and buyers are told which one a saree is.
const KINDS = ["Handloom", "Premium fancy"];
const IMAGES = ["imageUrl", "palluImageUrl", "borderImageUrl", "bodyImageUrl"];

function uploadImage(buffer, folder, options = {}) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: "image", ...options }, (error, result) =>
      error ? reject(error) : resolve(result)
    );
    stream.end(buffer);
  });
}

function parseList(value) {
  if (!value) return [];
  let list = value;
  if (!Array.isArray(list)) {
    try {
      list = JSON.parse(value);
    } catch {
      list = String(value).split(",");
    }
  }
  return Array.isArray(list) ? list.map((item) => text(item, 60)).filter(Boolean).slice(0, 20) : [];
}

const parseBoolean = (value) => value === true || value === "true" || value === "on";

function parseImage(value) {
  const url = text(value, 500);
  if (url && !/^https:\/\//.test(url) && !url.startsWith("/uploads/")) fail(400, "Please upload the image again.");
  return url;
}

// Only pictures our own styled-photo maker saved, so a real photo cannot be
// passed off as one, or the other way round.
const isStyled = (url) => /^https:\/\/res\.cloudinary\.com\/.+sahanvi\/styled\//.test(url);
const parseStyled = (value) => [...new Set((Array.isArray(value) ? value : []).map((url) => text(url, 500)).filter(isStyled))].slice(0, 3);

function parseStock(value) {
  const stock = Number(value === undefined || value === "" ? 1 : value);
  if (!Number.isInteger(stock) || stock < 0) fail(400, "Stock must be a whole number, 0 or more.");
  return stock;
}

function parsePrice(value) {
  const price = Number(String(value ?? "").replace(/[₹,\s]/g, ""));
  if (!Number.isInteger(price) || price < 1) fail(400, "Please enter the price in whole rupees.");
  return price;
}

// The fields both the admin and sellers may set. Ownership and review status
// are always decided by the route, never by the request.
function sareeFields(body) {
  const fields = {
    category: text(body.category, 60),
    type: text(body.type, 60),
    name: text(body.name, 140),
    code: text(body.code, 40).toUpperCase(),
    price: parsePrice(body.price),
    stock: parseStock(body.stock),
    kind: text(body.kind, 20),
    colour: text(body.colour, 40),
    description: text(body.description, 2000),
    fabric: text(body.fabric, 80),
    style: text(body.style, 80),
    zariType: text(body.zariType, 80),
    occasion: text(body.occasion, 80),
    length: text(body.length, 60) || "6.3 meters with blouse",
    blouseStatus: text(body.blouseStatus, 30) || "Unstitched",
    fallPico: parseBoolean(body.fallPico),
    customBlouseStitching: parseBoolean(body.customBlouseStitching)
  };
  for (const key of IMAGES) {
    fields[key] = parseImage(body[key]);
    if (isStyled(fields[key])) fail(400, "Please use a real photo of the saree here. Styled photos have their own place.");
  }
  fields.styledImages = parseStyled(body.styledImages);
  for (const key of LISTS) fields[key] = parseList(body[key]);
  if (!fields.name) fail(400, "Please enter the saree name.");
  if (!KINDS.includes(fields.kind)) fail(400, "Please choose handloom or premium fancy.");
  if (!fields.type) fail(400, "Please choose the saree type.");
  if (!fields.imageUrl) fail(400, "Please upload the main saree photo.");
  return fields;
}

// What shoppers receive: the seller's shop name and craft, nothing else.
function publicSaree(saree) {
  const { vendorId, vendorName, reviewStatus, reviewNote, vendor, __v, ...rest } = saree;
  return {
    ...rest,
    soldOut: rest.stock < 1 || rest.availability === "sold",
    seller: vendor?.shopName ? { name: vendor.shopName, craft: vendor.craft, city: vendor.pickupAddress?.city || "" } : null
  };
}

const PUBLIC_VENDOR = { path: "vendor", select: "shopName craft pickupAddress.city" };

module.exports = { KINDS, uploadImage, sareeFields, parseStock, parsePrice, publicSaree, PUBLIC_VENDOR };
