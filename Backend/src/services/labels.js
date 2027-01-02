const Counter = require("../models/Counter");
const Fulfilment = require("../models/Fulfilment");

const FIRST = 10000;

async function nextLabel() {
  const { value } = await Counter.findOneAndUpdate({ _id: "order-label" }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  return `SH${FIRST + value}`;
}

// One number per parcel, given once and never changed or used again. Safe to
// call more than once; at worst a number is skipped.
async function giveLabels(filter = {}) {
  const without = await Fulfilment.find({ ...filter, labelNumber: { $in: [null, ""] } }).sort({ createdAt: 1 }).select("_id");
  for (const { _id } of without) {
    await Fulfilment.updateOne({ _id, labelNumber: { $in: [null, ""] } }, { labelNumber: await nextLabel() });
  }
}

module.exports = { giveLabels };
