const crypto = require("crypto");
const cloudinary = require("../utils/cloudinary");
const { fail } = require("../utils/http");
const { frontendUrl } = require("../utils/email");
const { uploadImage } = require("./sarees");
const { isOurPhoto } = require("./gemini");

const FOLDER = "sahanvi/marketing";
const CREAM = "b_rgb:faf5ec";
const change = (url, how) => url.replace("/upload/", `/upload/${how}/`);

// Instagram takes only JPEG photos between 4:5 and 1.91:1, and cuts every photo
// of a carousel to the shape of the first. A cream edge is added instead of
// cutting the saree.
function forInstagram({ url, width, height }, many) {
  const ratio = width / height;
  const fits = ratio >= 0.8 && ratio <= 1.91;
  return change(url, fits && !many ? "c_limit,w_1440,h_1800,q_auto:good,f_jpg" : `c_pad,w_1080,h_1350,${CREAM},q_auto:good,f_jpg`);
}
const forFacebook = ({ url }) => change(url, "c_limit,w_2000,h_2000,q_auto:good,f_jpg");
const forAd = (url) => change(url, "c_limit,w_1080,h_1350,q_auto:good,f_jpg");

async function savePhoto(file) {
  if (!file) fail(400, "Please choose a photo.");
  const saved = await uploadImage(file.buffer, FOLDER);
  return { url: saved.secure_url, width: saved.width, height: saved.height };
}

// Lets the admin's browser send one video straight to Cloudinary.
function videoPermit() {
  const { cloud_name: cloud, api_key: apiKey, api_secret: secret } = cloudinary.config();
  if (!cloud || !apiKey || !secret) fail(503, "Video upload is not available right now.");
  const signed = { allowed_formats: "mp4,mov", public_id: `${FOLDER}/${crypto.randomUUID()}`, timestamp: Math.floor(Date.now() / 1000) };
  return { url: `https://api.cloudinary.com/v1_1/${cloud}/video/upload`, fields: { ...signed, api_key: apiKey, signature: cloudinary.utils.api_sign_request(signed, secret) } };
}

// A saree photo already in the shop, or something uploaded above.
const isOurFile = (url) => isOurPhoto(url) && url.includes("/upload/");

const shopLink = (code, source, name) =>
  `${frontendUrl().replace(/\/$/, "")}/${code ? `product/${encodeURIComponent(code)}` : "new-arrivals"}?from=${source}-${name}`;

module.exports = { forInstagram, forFacebook, forAd, savePhoto, videoPermit, isOurFile, shopLink };
