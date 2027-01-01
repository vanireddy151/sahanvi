const crypto = require("crypto");
const Order = require("../models/Order");
const User = require("../models/User");
const { hashPassword } = require("../utils/password");
const { signToken } = require("../utils/token");
const { sendEmail, frontendUrl } = require("../utils/email");

const LINK_DAYS = 7;

// Called when a guest's payment arrives. The email address has not been proven
// to belong to this buyer, so an existing account is never opened for them;
// the order is only filed under it.
async function attachGuest(order) {
  if (order.customer) return order;

  let user = await User.findOne({ email: order.customerEmail });
  if (!user) {
    try {
      user = await User.create({
        name: order.customerName,
        email: order.customerEmail,
        phone: order.customerPhone,
        emailVerified: false,
        createdByOrder: order._id,
        ...hashPassword(crypto.randomBytes(32).toString("hex"))
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      user = await User.findOne({ email: order.customerEmail });
    }
  }

  const attached = await Order.findOneAndUpdate({ _id: order._id, customer: null }, { customer: user._id }, { returnDocument: "after" });
  if (!attached) return Order.findById(order._id);

  if (!user.emailVerified) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const isNew = String(user.createdByOrder) === String(order._id);
    await User.updateOne(
      { _id: user._id },
      {
        resetPasswordToken: crypto.createHash("sha256").update(rawToken).digest("hex"),
        resetPasswordExpires: new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000),
        // Someone else may have bought with this address first: end their
        // session so they cannot see this order.
        ...(isNew ? {} : { $inc: { tokenVersion: 1 } })
      }
    );
    sendEmail({
      to: user.email,
      subject: "Your Sahanvi account is ready",
      heading: "Set a password for your account",
      paragraphs: [
        `Hello ${order.customerName}, we created an account with this email so you can follow order ${order.orderNumber}.`,
        `Choose a password to sign in at any time. This link works for ${LINK_DAYS} days.`
      ],
      button: { url: `${frontendUrl()}/reset-password?token=${rawToken}`, label: "Set my password" }
    });
  }
  return attached;
}

// Signs in a brand-new buyer straight after paying. Only for the account this
// very order created, and only until its owner proves the email or someone
// else orders with it.
async function guestSession(order) {
  const user = await User.findById(order.customer);
  const isTheirs = user && !user.emailVerified && !user.tokenVersion && String(user.createdByOrder) === String(order._id);
  if (!isTheirs) return { account: "existing" };
  return {
    account: "created",
    token: signToken({ id: user._id, role: user.role, v: 0 }),
    user: { id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role }
  };
}

module.exports = { attachGuest, guestSession };
