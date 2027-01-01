// Google makes the try-on pictures: https://ai.google.dev/gemini-api/docs/image-generation
const crypto = require("crypto");

const MODEL = "gemini-nano-banana-3";
const PROMPT = `The first photo is a customer. The other photos all show one saree: first the whole saree, then close-ups where there are any.
Edit the first photo so that the customer is wearing this exact saree, draped in the classic Indian nivi style with neat pleats and the pallu over the left shoulder, with a modest matching blouse.
Keep the customer's face, skin tone, hair, body shape and pose exactly as they are, and keep the background.
Copy the saree's colours, border, zari and motifs exactly from its photos. If a saree photo shows another person or a mannequin, take only the saree from it.
Return one realistic full photo with no text or logo added.`;

const NOT_USABLE = "This photo could not be used. Please choose a clear, fully clothed photo of yourself.";
const NOT_MADE = "The picture could not be made. Please try another photo.";

// Finished pictures wait here, in memory only, until the customer's browser
// collects them. A restart loses them, and the customer's pack is given back.
const KEEP_MS = 15 * 60 * 1000;
const MAX_JOBS = 60;
const jobs = new Map();
setInterval(() => {
  for (const [id, { at }] of jobs) if (Date.now() - at > KEEP_MS) jobs.delete(id);
}, 60 * 1000).unref();

// Only our own photo store: sellers supply these addresses.
const isOurPhoto = (url) => /^https:\/\/res\.cloudinary\.com\//.test(url || "");
const smaller = (url) => url.replace("/image/upload/", "/image/upload/c_limit,w_1400,h_1400,q_auto:good,f_jpg/");

async function download(url) {
  const response = await fetch(smaller(url), { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Saree photo ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const imagePart = (buffer, type) => ({ type: "image", mime_type: type, data: buffer.toString("base64") });

async function makePicture(input) {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json", "Api-Revision": "2026-05-20" },
    body: JSON.stringify({
      model: MODEL,
      // Without this Google would keep the customer's photo in our account.
      store: false,
      input,
      response_format: { type: "image", aspect_ratio: "3:4", image_size: "1K", mime_type: "image/jpeg" },
      safety_settings: [{ type: "sexually_explicit", threshold: "block_medium_and_above" }]
    }),
    signal: AbortSignal.timeout(180000)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const { code, message } = data?.error || {};
    console.error("Try-on failed:", response.status, code, message);
    return { problem: ["safety", "prohibited_content", "blocklist", "jailbreak"].includes(code) ? NOT_USABLE : NOT_MADE };
  }
  const image = (data?.steps || []).filter(({ type }) => type === "model_output").flatMap(({ content }) => content || []).find(({ type }) => type === "image");
  if (!image?.data) console.error("Try-on gave no picture:", data?.status);
  return image?.data ? { image: `data:${image.mime_type || "image/jpeg"};base64,${image.data}` } : { problem: NOT_MADE };
}

// Starts a picture and returns its id at once; making it takes up to a minute.
async function startPicture(personPhoto, sareePhotos) {
  if (jobs.size >= MAX_JOBS) throw new Error("Too many pictures at once");
  const [whole, ...closeUps] = sareePhotos;
  const photos = await Promise.all([download(whole), ...closeUps.map((url) => download(url).catch(() => null))]);

  const id = crypto.randomUUID();
  const job = { at: Date.now() };
  jobs.set(id, job);
  makePicture([{ type: "text", text: PROMPT }, imagePart(personPhoto.buffer, personPhoto.mimetype), ...photos.filter(Boolean).map((photo) => imagePart(photo, "image/jpeg"))])
    .catch((error) => {
      console.error("Try-on failed:", error.message);
      return { problem: NOT_MADE };
    })
    .then((result) => Object.assign(job, { at: Date.now(), result }));
  return id;
}

// Returns { image }, { problem }, { lost }, or {} while it is still being made.
const checkPicture = (id) => (jobs.has(id) ? jobs.get(id).result || {} : { lost: true });

module.exports = { startPicture, checkPicture, isOurPhoto, KEEP_MS, jobs };
