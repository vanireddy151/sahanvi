const express = require("express");
const crypto = require("crypto");
const User = require("../models/User");
const { hashPassword, verifyPassword } = require("../utils/password");
const { signToken } = require("../utils/token");
const { loadUser } = require("../middleware/auth");
const rateLimit = require("../middleware/rateLimit");
const { sendEmail, frontendUrl } = require("../utils/email");

const router = express.Router();

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role
});

function createVerificationToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");
  return { rawToken, hashedToken };
}

const sendVerificationEmail = (user, rawToken, isSeller) =>
  sendEmail({
    to: user.email,
    subject: "Verify your Sahanvi account",
    heading: "Confirm your email",
    paragraphs: [`Hello ${user.name}, please confirm your email address to activate your account.`, "This link expires in 24 hours."],
    button: { url: `${frontendUrl()}/verify-email?token=${rawToken}${isSeller ? "&for=seller" : ""}`, label: "Verify email" }
  });

const sendResetEmail = (user, rawToken) =>
  sendEmail({
    to: user.email,
    subject: "Reset your Sahanvi password",
    heading: "Reset your password",
    paragraphs: [
      `Hello ${user.name}, use the link below to set a new password. It expires in 1 hour.`,
      "If you did not ask for this, you can ignore this email."
    ],
    button: { url: `${frontendUrl()}/reset-password?token=${rawToken}`, label: "Reset password" }
  });

// Stops password guessing and email flooding.
router.use(["/login", "/register", "/forgot-password", "/reset-password", "/resend-verification"], rateLimit({ max: 20, minutes: 15 }));

router.post("/register", async (req, res, next) => {
  try {
    const { name, phone = "", password } = req.body;
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!name || !email || !password) {
      res.status(400).json({ message: "Name, email, and password are required." });
      return;
    }

    if (String(password).length < 8) {
      res.status(400).json({ message: "Password must be at least 8 characters." });
      return;
    }

    const passwordFields = hashPassword(String(password));
    const { rawToken, hashedToken } = createVerificationToken();
    const user = await User.create({
      name: String(name).trim(),
      email,
      phone: String(phone).trim(),
      ...passwordFields,
      emailVerified: false,
      verificationToken: hashedToken,
      verificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });

    res.status(201).json({
      message: "Account created. Please check your email to verify your account before signing in.",
      user: publicUser(user)
    });

    sendVerificationEmail(user, rawToken, req.body.accountType === "seller");
  } catch (error) {
    if (error.code === 11000) {
      res.status(409).json({ message: "This email already has an account. Sign in, or use Forgot password to set a new one." });
      return;
    }
    next(error);
  }
});

router.post("/verify-email", async (req, res, next) => {
  try {
    const token = String(req.body.token || "");
    if (!token) {
      res.status(400).json({ message: "Verification token is required." });
      return;
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      verificationToken: hashedToken,
      verificationExpires: { $gt: new Date() }
    });

    if (!user) {
      res.status(400).json({ message: "This verification link is invalid or has expired." });
      return;
    }

    user.emailVerified = true;
    user.verificationToken = undefined;
    user.verificationExpires = undefined;
    await user.save();

    res.json({
      message: "Email verified successfully. You can now sign in.",
      user: publicUser(user),
      token: signToken({ id: user._id, role: user.role, v: user.tokenVersion || 0 })
    });
  } catch (error) {
    next(error);
  }
});

router.post("/resend-verification", async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!email) {
      res.status(400).json({ message: "Email is required." });
      return;
    }

    const user = await User.findOne({ email });
    if (!user || user.emailVerified) {
      res.json({ message: "If that email needs verification, a new link has been sent." });
      return;
    }

    const { rawToken, hashedToken } = createVerificationToken();
    user.verificationToken = hashedToken;
    user.verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    res.json({ message: "If that email needs verification, a new link has been sent." });

    sendVerificationEmail(user, rawToken);
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email || "").trim().toLowerCase() });

    if (!user || !verifyPassword(String(password || ""), user)) {
      res.status(401).json({ message: "Invalid email or password." });
      return;
    }

    if (!user.emailVerified) {
      res.status(403).json({ message: "Please verify your email before signing in.", unverified: true });
      return;
    }

    res.json({
      user: publicUser(user),
      token: signToken({ id: user._id, role: user.role, v: user.tokenVersion || 0 })
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", async (req, res, next) => {
  try {
    const user = await loadUser(req);
    if (!user) {
      res.status(401).json({ message: "Not signed in." });
      return;
    }

    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post("/forgot-password", async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ message: "Email is required." });
      return;
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    // Always respond with success to avoid user enumeration
    if (!user) {
      res.json({ message: "If that email is registered, a reset link has been sent." });
      return;
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 3600000); // 1 hour
    await user.save();

    // Respond immediately — don't block on the email send
    res.json({ message: "If that email is registered, a reset link has been sent." });

    sendResetEmail(user, rawToken);
  } catch (error) {
    next(error);
  }
});

router.post("/reset-password", async (req, res, next) => {
  try {
    const token = String(req.body.token || "");
    const password = String(req.body.password || "");
    if (!token || !password) {
      res.status(400).json({ message: "Token and new password are required." });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ message: "Password must be at least 8 characters." });
      return;
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() }
    });

    if (!user) {
      res.status(400).json({ message: "This reset link is invalid or has expired." });
      return;
    }

    const passwordFields = hashPassword(password);
    user.passwordHash = passwordFields.passwordHash;
    user.passwordSalt = passwordFields.passwordSalt;
    // Opening the link proves the email is theirs. Older sessions end here.
    user.emailVerified = true;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: "Password updated successfully. You can now sign in." });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
