const mongoose = require("mongoose");

// Running numbers, such as the last order label given out.
const counterSchema = new mongoose.Schema({ _id: String, value: { type: Number, default: 0 } });

module.exports = mongoose.model("Counter", counterSchema);
