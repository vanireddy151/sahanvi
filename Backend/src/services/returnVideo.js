const crypto = require("crypto");
const cloudinary = require("../utils/cloudinary");
const { fail } = require("../utils/http");

const folderFor = (fulfilmentId) => `sahanvi/returns/${fulfilmentId}`;
const FORMATS = ["mp4", "mov", "webm", "3gp", "mkv", "avi", "m4v"];

// Permission for the customer's browser to send one private video straight to
// Cloudinary. It is too big to pass through this server.
function uploadPermit(fulfilmentId) {
  const { cloud_name: cloud, api_key: apiKey, api_secret: secret } = cloudinary.config();
  if (!cloud || !apiKey || !secret) fail(503, "Video upload is not available right now. Please email your video to orders@sahanvi.com.");
  const signed = {
    allowed_formats: FORMATS.join(","),
    public_id: `${folderFor(fulfilmentId)}/${crypto.randomUUID()}`,
    timestamp: Math.floor(Date.now() / 1000),
    type: "authenticated"
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${cloud}/video/upload`,
    fields: { ...signed, api_key: apiKey, signature: cloudinary.utils.api_sign_request(signed, secret) }
  };
}

// Checks that the video really arrived, and belongs to this parcel.
async function readVideo(fulfilmentId, id) {
  const wanted = String(id || "");
  if (!wanted) fail(400, "Please add the video of you opening the parcel. We cannot accept a return without it.");
  if (!wanted.startsWith(`${folderFor(fulfilmentId)}/`)) fail(400, "Please upload your video again.");
  try {
    const { public_id: publicId, format } = await cloudinary.api.resource(wanted, { resource_type: "video", type: "authenticated" });
    return { id: publicId, format };
  } catch (error) {
    console.error("Return video:", error?.error?.message || error.message);
    return fail(400, "Your video did not arrive. Please upload it again.");
  }
}

const videoLink = ({ id, format }) =>
  cloudinary.utils.private_download_url(id, format, { resource_type: "video", type: "authenticated", expires_at: Math.floor(Date.now() / 1000) + 30 * 60 });

module.exports = { uploadPermit, readVideo, videoLink };
