const Counter = require("../models/Counter");
const { makeStyledPicture, isOurPhoto, geminiKey } = require("./gemini");
const { uploadImage } = require("./sarees");
const { fail, text } = require("../utils/http");

const MOST_A_DAY = { seller: 15, admin: 60, everyone: 150 };

const scenes = {
  model: "The saree is worn by an adult Indian woman of about 30, a professional model who does not look like any real or famous person. It is draped in the classic nivi style with neat pleats, the border clearly visible and the pallu over the left shoulder, with a modest matching blouse and traditional gold jewellery. She stands in a softly lit warm studio, shown from head to knees.",
  folded: "The saree is neatly folded with its border and a little of the pallu showing, lying at a slight angle on a dark stone surface, seen from above in soft daylight. A few white jasmine buds and one small brass pot lie beside it. No people.",
  drape: "The saree is draped in graceful folds over a wooden stand, its border and pallu spread out to show the full design, in front of a plain warm wall in soft daylight. No people."
};

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const count = (who, by) => Counter.findOneAndUpdate({ _id: `styled:${today()}:${who}` }, { $inc: { value: by } }, { upsert: true, returnDocument: "after" });

function promptFor(scene, body) {
  const list = (value) => (Array.isArray(value) ? value : [value]).map((item) => text(item, 60)).filter(Boolean).slice(0, 6).join(", ");
  const facts = [["Type", body.type], ["Main colour", body.colour], ["Material", body.material], ["Fabric", body.fabric], ["Border", body.border], ["Design", body.design], ["Zari", body.zariColour], ["Pallu", body.palluColour]]
    .map(([label, value]) => [label, list(value)])
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`);
  return `The photos all show one real saree that is for sale: first the whole saree, then close-ups where there are any.
Make one realistic photograph of this same saree for an online shop. ${scene}
It must be the same saree. Copy its exact colours, border width, zari, motifs and their spacing from the photos, and do not make them brighter, richer or more detailed than they are. Do not add a design that the photos do not show.
${facts.length ? `The seller describes it like this. Where the words and the photos differ, follow the photos. ${facts.join(". ")}.\\n` : ""}No text, logo or watermark.`;
}

// Makes one extra photo of a saree from its real photos.
async function makeStyled(body, { id, isAdmin }) {
  if (!geminiKey()) fail(503, "Styled photos are not switched on yet.");
  const scene = scenes[body.scene] || fail(400, "Please choose a style.");
  const photos = [body.imageUrl, body.bodyImageUrl, body.borderImageUrl, body.palluImageUrl].map((url) => text(url, 500));
  if (!isOurPhoto(photos[0])) fail(400, "Please add the full saree photo first.");

  const who = isAdmin ? "admin" : String(id);
  const [own, all] = await Promise.all([count(who, 1), count("everyone", 1)]);
  const giveBack = () => Promise.all([count(who, -1), count("everyone", -1)]);
  if (own.value > MOST_A_DAY[isAdmin ? "admin" : "seller"] || all.value > MOST_A_DAY.everyone) {
    await giveBack();
    fail(429, "You have made the most styled photos allowed for today. Please try again tomorrow.");
  }

  let result;
  try {
    result = await makeStyledPicture(promptFor(scene, body), photos.filter(isOurPhoto));
  } catch (error) {
    console.error("Styled photo:", error.message);
    result = {};
  }
  if (!result.image) {
    await giveBack();
    fail(502, "The photo could not be made. Please try again, or use clearer photos of the saree.");
  }
  const { secure_url: url } = await uploadImage(Buffer.from(result.image.split(",")[1], "base64"), "sahanvi/styled");
  return { url, left: MOST_A_DAY[isAdmin ? "admin" : "seller"] - own.value };
}

module.exports = { makeStyled, MOST_A_DAY };
