const express = require("express");
const cors = require("cors");
const path = require("path");
const sareeRoutes = require("./routes/sareeRoutes");
const authRoutes = require("./routes/authRoutes");
const inquiryRoutes = require("./routes/inquiryRoutes");
const payments = require("./routes/paymentRoutes");
const vendorRoutes = require("./routes/vendorRoutes");
const adminRoutes = require("./routes/adminRoutes");
const testimonialRoutes = require("./routes/testimonialRoutes");
const tryonRoutes = require("./routes/tryonRoutes");
const marketing = require("./routes/marketingRoutes");

const app = express();

// The host's proxy sets the real client address, which rate limiting needs.
app.set("trust proxy", 1);
app.use(cors());
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), payments.webhook);
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.get("/", (req, res) => {
  res.json({
    name: "Sahanvi Handloom Sarees API",
    status: "running"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    database: "configured"
  });
});

app.use("/api/sarees", sareeRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/payments", payments.router);
app.use("/api/vendors", vendorRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/testimonials", testimonialRoutes);
app.use("/api/tryon", tryonRoutes);
app.use("/api/marketing", marketing.router);

app.use((error, req, res, next) => {
  let status = error.status || 500;
  let message = error.message;

  if (error.code === 11000) {
    status = 409;
    message = error.keyPattern?.code ? "This saree code is already in use." : "This already exists.";
  } else if (error.name === "ValidationError") {
    status = 400;
    message = Object.values(error.errors)[0]?.message || "Please check the details.";
  } else if (error.name === "CastError") {
    status = 404;
    message = "Not found.";
  } else if (error.name === "MulterError") {
    status = 400;
  } else if (status >= 500 && !error.status) {
    console.error(error);
    message = "Something went wrong. Please try again.";
  }

  // `error` is kept alongside `message` for older pages that read it.
  res.status(status).json({ message, error: message });
});

module.exports = app;
