require("dotenv").config();

const connectDB = require("./config/db");
const Saree = require("./models/Saree");
const User = require("./models/User");
const Inquiry = require("./models/Inquiry");
const Vendor = require("./models/Vendor");
const Order = require("./models/Order");
const Fulfilment = require("./models/Fulfilment");

const setupDatabase = async () => {
  await connectDB();

  await User.init();
  await Saree.init();
  await Inquiry.init();
  await Vendor.init();
  await Order.init();
  await Fulfilment.init();

  console.log("MongoDB database is ready.");
  process.exit(0);
};

setupDatabase().catch((error) => {
  console.error("MongoDB setup failed:", error.message);
  process.exit(1);
});
