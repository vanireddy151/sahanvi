const User = require("../models/User");
const Vendor = require("../models/Vendor");
const { verifyToken } = require("../utils/token");

function getAuthUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  return verifyToken(token);
}

// The role is read from the database, not the token, so removing someone's
// access takes effect immediately.
async function loadUser(req) {
  const payload = getAuthUser(req);
  const user = payload && (await User.findById(payload.id));
  return user && (user.tokenVersion || 0) === (payload.v || 0) ? user : null;
}

// For pages that work signed in or not.
async function optionalUser(req, res, next) {
  try {
    req.user = await loadUser(req);
    next();
  } catch (error) {
    next(error);
  }
}

async function requireUser(req, res, next) {
  try {
    const user = await loadUser(req);
    if (!user) {
      res.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

async function requireAdmin(req, res, next) {
  try {
    const user = await loadUser(req);
    if (!user || user.role !== "admin") {
      res.status(401).json({ message: "Admin sign-in required." });
      return;
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

// Use after requireUser.
async function requireVendor(req, res, next) {
  try {
    req.vendor = await Vendor.findOne({ user: req.user._id });
    if (!req.vendor) {
      res.status(403).json({ message: "You do not have a seller account yet." });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

// Suspended sellers keep access to existing orders, but cannot list.
function requireApprovedVendor(req, res, next) {
  if (req.vendor.status !== "approved") {
    res.status(403).json({ message: "Your seller account must be approved before you can add or change sarees." });
    return;
  }
  next();
}

module.exports = { loadUser, optionalUser, requireUser, requireAdmin, requireVendor, requireApprovedVendor };
