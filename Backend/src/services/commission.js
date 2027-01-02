const mongoose = require("mongoose");
const { fail } = require("../utils/http");

// Price bands, lowest first. `upTo` is the highest saree price in the band;
// the last band has no limit (null).
const bandSchema = new mongoose.Schema(
  { upTo: { type: Number, default: null }, rate: { type: Number, required: true } },
  { _id: false }
);

const STARTING_BANDS = [
  { upTo: 10000, rate: 10 },
  { upTo: 50000, rate: 5 },
  { upTo: 100000, rate: 4 },
  { upTo: null, rate: 4 }
];

const CommissionSetting = mongoose.model(
  "CommissionSetting",
  new mongoose.Schema({ _id: { type: String, default: "standard" }, bands: [bandSchema] }, { timestamps: true })
);

async function standardBands() {
  const saved = await CommissionSetting.findById("standard").lean();
  return saved?.bands?.length ? saved.bands : STARTING_BANDS;
}

const saveStandardBands = (bands) =>
  CommissionSetting.findByIdAndUpdate("standard", { bands }, { upsert: true, returnDocument: "after" });

// A seller with no bands of their own follows the standard ones.
const bandsFor = async (vendor) => (vendor.commissionBands?.length ? vendor.commissionBands : standardBands());

const rateFor = (bands, price) => bands.find((band) => band.upTo == null || price <= band.upTo).rate;

function readBands(input) {
  if (!Array.isArray(input) || !input.length || input.length > 10) fail(400, "Please add between 1 and 10 price bands.");
  let previous = 0;
  return input.map((band, index) => {
    const last = index === input.length - 1;
    const rate = band?.rate === "" || band?.rate == null ? NaN : Number(band.rate);
    if (!(rate >= 0 && rate <= 90)) fail(400, "Each service fee must be between 0 and 90 percent.");
    if (last) return { upTo: null, rate };
    const upTo = Number(band.upTo);
    if (!Number.isInteger(upTo) || upTo <= previous) fail(400, "Each price limit must be a whole number, higher than the one before it.");
    previous = upTo;
    return { upTo, rate };
  });
}

module.exports = { bandSchema, standardBands, saveStandardBands, bandsFor, rateFor, readBands };
