const crypto = require("crypto");
const Order = require("../models/Order");
const Saree = require("../models/Saree");
const Vendor = require("../models/Vendor");
const Fulfilment = require("../models/Fulfilment");
const { attachGuest } = require("./guests");
const { giveLabels } = require("./labels");
const { bandsFor, rateFor } = require("./commission");
const { fail, text, readSource } = require("../utils/http");
const { sendEmail, frontendUrl } = require("../utils/email");

const GST_RATE = 0.05;
const HOLD_MINUTES = 20;
const returnWindowMs = () => Number(process.env.RETURN_WINDOW_HOURS || 24) * 60 * 60 * 1000;

const gstFor = (item) => Math.round(item.unitPrice * item.quantity * GST_RATE);
const sumOf = (items, value) => items.reduce((total, item) => total + value(item), 0);

// What shoppers may see and buy. Sarees saved before the marketplace have no
// reviewStatus, so exclude the blocked states instead of requiring "approved".
const publicFilter = () => ({
  availability: "available",
  reviewStatus: { $nin: ["pending", "rejected"] },
  stock: { $gt: 0 }
});

async function takeStock(items) {
  const taken = [];
  for (const item of items) {
    const result = await Saree.updateOne(
      { _id: item.saree, ...publicFilter(), stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } }
    );
    if (!result.modifiedCount) {
      await returnStock(taken);
      return item;
    }
    taken.push(item);
  }
  return null;
}

async function returnStock(items) {
  for (const item of items) await Saree.updateOne({ _id: item.saree }, { $inc: { stock: item.quantity } });
}

async function expireHolds(filter = { holdExpiresAt: { $lt: new Date() } }) {
  const stale = await Order.find({ ...filter, paymentStatus: "awaiting_payment" }).select("_id");
  for (const { _id } of stale) {
    const order = await Order.findOneAndUpdate({ _id, paymentStatus: "awaiting_payment" }, { paymentStatus: "expired" });
    if (order) await returnStock(order.items);
  }
}

function readDelivery(input = {}) {
  const delivery = {
    name: text(input.name, 100),
    email: text(input.email, 200).toLowerCase(),
    phone: text(input.phone, 20).replace(/[\s-]/g, "").replace(/^\+?91(?=\d{10}$)/, ""),
    line: text(input.line, 240),
    city: text(input.city, 80),
    state: text(input.state, 80),
    pincode: text(input.pincode, 6)
  };
  if (!delivery.name || !delivery.line || !delivery.city || !delivery.state) fail(400, "Please complete the delivery address.");
  if (!/^\S+@\S+\.\S+$/.test(delivery.email)) fail(400, "Please enter a valid email address.");
  if (!/^[6-9]\d{9}$/.test(delivery.phone)) fail(400, "Please enter a 10-digit mobile number.");
  if (!/^[1-9]\d{5}$/.test(delivery.pincode)) fail(400, "Please enter a 6-digit PIN code.");
  return delivery;
}

async function createRazorpayOrder(amountInRupees, receipt) {
  const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret } = process.env;
  if (!keyId || !keySecret) fail(500, "Payments are not configured on the server.");

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ amount: amountInRupees * 100, currency: "INR", receipt, payment_capture: 1 })
  });
  const data = await response.json();
  if (!response.ok) fail(502, data?.error?.description || "Unable to start the payment. Please try again.");
  return { keyId, razorpayOrder: data };
}

// Prices, sellers and stock all come from the database. The browser only says
// which sarees and how many.
// `user` is null for a guest; their account is made when the payment arrives.
async function startCheckout(user, body) {
  const delivery = readDelivery(body.delivery);
  const wanted = new Map();
  for (const entry of Array.isArray(body.items) ? body.items.slice(0, 30) : []) {
    const quantity = Number(entry?.quantity ?? 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) fail(400, "Please check the quantities in your cart.");
    wanted.set(text(entry?.code, 40).toUpperCase(), quantity);
  }
  if (!wanted.size) fail(400, "Your cart is empty.");

  // Free anything abandoned, including this shopper's own earlier attempt.
  await expireHolds();
  if (user) await expireHolds({ customer: user._id });
  // A guest trying again proves the earlier attempt was theirs by its Razorpay id.
  const retryOf = text(body.retryOf, 80);
  if (!user && retryOf) await expireHolds({ razorpayOrderId: retryOf, guest: true });

  const sarees = await Saree.find({ code: { $in: [...wanted.keys()] }, ...publicFilter() });
  const missing = [...wanted.keys()].filter((code) => !sarees.some((saree) => saree.code === code));
  if (missing.length) fail(409, `No longer available: ${missing.join(", ")}. Please remove it from your cart.`);

  const items = sarees.map((saree) => ({
    saree: saree._id,
    vendor: saree.vendor || null,
    code: saree.code,
    name: saree.name,
    image: saree.imageUrl,
    price: `₹${saree.price.toLocaleString("en-IN")}`,
    unitPrice: saree.price,
    quantity: wanted.get(saree.code)
  }));

  const subtotal = sumOf(items, (item) => item.unitPrice * item.quantity);
  const gst = sumOf(items, gstFor);
  const orderNumber = `SH${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}`.toUpperCase();

  const unavailable = await takeStock(items);
  if (unavailable) fail(409, `${unavailable.name} (${unavailable.code}) does not have enough stock.`);

  try {
    const { keyId, razorpayOrder } = await createRazorpayOrder(subtotal + gst, orderNumber);
    await Order.create({
      orderNumber,
      customer: user?._id,
      guest: !user,
      customerName: delivery.name,
      customerEmail: delivery.email,
      customerPhone: delivery.phone,
      address: `${delivery.line}, ${delivery.city}, ${delivery.state} - ${delivery.pincode}`,
      items,
      subtotal,
      gst,
      total: subtotal + gst,
      razorpayOrderId: razorpayOrder.id,
      paymentStatus: "awaiting_payment",
      cameFrom: readSource(body.cameFrom),
      holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60 * 1000),
      status: "Awaiting payment"
    });
    return { keyId, order: razorpayOrder, orderNumber, subtotal, gst, total: subtotal + gst };
  } catch (error) {
    await returnStock(items);
    throw error;
  }
}

async function createFulfilments(order) {
  const groups = new Map();
  for (const item of order.items) {
    const key = item.vendor ? String(item.vendor) : "";
    groups.set(key, [...(groups.get(key) || []), item]);
  }

  for (const [vendorId, items] of groups) {
    const vendor = vendorId ? await Vendor.findById(vendorId).populate("user", "email") : null;
    const subtotal = sumOf(items, (item) => item.unitPrice * item.quantity);
    const bands = vendor ? await bandsFor(vendor) : null;
    const lines = items.map(({ saree, code, name, image, unitPrice, quantity }) => {
      const commissionRate = bands ? rateFor(bands, unitPrice) : 0;
      return { saree, code, name, image, unitPrice, quantity, commissionRate, commission: Math.round((unitPrice * quantity * commissionRate) / 100) };
    });
    const gst = sumOf(items, gstFor);
    const commission = sumOf(lines, (line) => line.commission);

    const result = await Fulfilment.updateOne(
      { order: order._id, vendor: vendorId || null },
      {
        $setOnInsert: {
          orderNumber: order.orderNumber,
          items: lines,
          subtotal,
          gst,
          commission,
          // Sellers pay the GST to the government, so it is passed on to them.
          vendorAmount: vendor ? subtotal - commission + gst : 0
        }
      },
      { upsert: true }
    );
    // A paid order must go through even if this fails; the server tries again later.
    await giveLabels({ order: order._id }).catch((error) => console.error("Labels:", error.message));

    if (result.upsertedCount && vendor) {
      sendEmail({
        to: vendor.user?.email,
        subject: `New order ${order.orderNumber} to dispatch`,
        heading: "You have a new order",
        paragraphs: [
          `Hello ${vendor.contactName}, please pack and dispatch: ${items.map((item) => `${item.name} (${item.code}) x ${item.quantity}`).join(", ")}.`,
          "Add the courier and tracking number in your seller dashboard once it is sent."
        ],
        button: { url: `${frontendUrl()}/vendor`, label: "Open seller dashboard" }
      });
    }
  }
}

// Safe to call more than once: the browser and the Razorpay webhook both report
// the same payment.
async function recordPayment({ razorpayOrderId, paymentId, signature = "" }) {
  const payment = { razorpayPaymentId: paymentId, ...(signature ? { razorpaySignature: signature } : {}) };
  let order = await Order.findOneAndUpdate(
    { razorpayOrderId, paymentStatus: "awaiting_payment" },
    { ...payment, paymentStatus: "paid", status: "Order placed" },
    { returnDocument: "after" }
  );
  const isNew = Boolean(order);

  if (!order) {
    // Paid after the hold lapsed: try to take the stock again.
    const late = await Order.findOneAndUpdate(
      { razorpayOrderId, paymentStatus: "expired" },
      { ...payment, paymentStatus: "processing" },
      { returnDocument: "after" }
    );
    if (late) {
      const unavailable = await takeStock(late.items);
      late.paymentStatus = unavailable ? "needs_refund" : "paid";
      late.status = unavailable ? "Refund due" : "Order placed";
      order = await late.save();
    } else {
      order = await Order.findOne({ razorpayOrderId });
    }
  }

  if (!order) fail(404, "We could not find this order.");
  if (order.guest && !order.customer) order = await attachGuest(order);
  if (order.paymentStatus === "paid" && order.customer) await createFulfilments(order);
  if (isNew) {
    sendEmail({
      to: order.customerEmail,
      subject: `Order ${order.orderNumber} confirmed`,
      heading: "Thank you for your order",
      paragraphs: [
        `Hello ${order.customerName}, we have received your payment of ₹${order.total.toLocaleString("en-IN")}.`,
        "We will email you the tracking details as soon as your saree is dispatched."
      ],
      button: { url: `${frontendUrl()}/profile`, label: "View your order" }
    });
  }
  return order;
}

async function dispatch(filter, body) {
  const courierName = text(body.courierName, 80);
  const trackingNumber = text(body.trackingNumber, 80);
  if (!courierName || !trackingNumber) fail(400, "Courier name and tracking number are required.");

  const fulfilment = await Fulfilment.findOneAndUpdate(
    { ...filter, status: { $in: ["to_dispatch", "dispatched"] } },
    { status: "dispatched", courierName, trackingNumber, dispatchedAt: new Date() },
    { returnDocument: "after" }
  );
  if (!fulfilment) fail(404, "This order was not found, or has already been delivered.");

  const order = await Order.findById(fulfilment.order);
  sendEmail({
    to: order?.customerEmail,
    subject: `Order ${fulfilment.orderNumber} is on its way`,
    heading: "Your saree has been dispatched",
    paragraphs: [
      `Hello ${order?.customerName}, your order is on its way with ${courierName}.`,
      `Tracking number: ${trackingNumber}`,
      `Label number on your parcel: ${fulfilment.labelNumber || fulfilment.orderNumber}`,
      "IMPORTANT: when it arrives, record one video without cuts, from the sealed parcel until the saree is fully out of its packing. We can only accept a return with this video.",
      "If anything is wrong, do not drape or use the saree. Keep it in its Sahanvi packing and ask for a return from your orders page within 24 hours of delivery.",
      "Please also confirm delivery from your orders page."
    ],
    button: { url: `${frontendUrl()}/profile`, label: "View your order" }
  });
  return fulfilment;
}

async function markDelivered(filter, deliveredBy) {
  const now = new Date();
  const returnUntil = new Date(now.getTime() + returnWindowMs());
  const fulfilment = await Fulfilment.findOneAndUpdate(
    { ...filter, status: "dispatched" },
    { status: "delivered", deliveredAt: now, deliveredBy, returnUntil, "payout.releaseAt": returnUntil },
    { returnDocument: "after" }
  );
  if (!fulfilment) fail(409, "Only a dispatched order can be marked as delivered.");
  return fulfilment;
}

function payoutState(fulfilment) {
  const { payout = {}, returnRequest } = fulfilment;
  if (!fulfilment.vendor) return "none";
  if (payout.paidAt) return "paid";
  if (["sending", "sent"].includes(payout.state)) return "sending";
  if (returnRequest?.status === "approved") return "cancelled";
  if (!payout.releaseAt) return fulfilment.status === "to_dispatch" ? "awaiting_dispatch" : "awaiting_delivery";
  if (returnRequest?.status === "requested") return "on_hold";
  if (payout.state === "failed") return "failed";
  if (payout.releaseAt > new Date()) return "return_window";
  return payout.requestedAt ? "requested" : "ready";
}

async function customerOrders(user) {
  // Orders from before the marketplace carry only an email address.
  const orders = await Order.find({
    // Only a proven email may claim them.
    $or: [{ customer: user._id }, ...(user.emailVerified ? [{ customer: null, guest: { $ne: true }, customerEmail: user.email }] : [])],
    paymentStatus: { $in: ["paid", "processing", "needs_refund"] }
  })
    .sort({ createdAt: -1 })
    .select("-razorpaySignature")
    .lean();
  const fulfilments = await Fulfilment.find({ order: { $in: orders.map((order) => order._id) } })
    .select("-commission -items.commission -items.commissionRate -vendorAmount -payout -refund.error")
    .populate("vendor", "shopName")
    .lean();
  return orders.map((order) => ({
    ...order,
    fulfilments: fulfilments.filter((fulfilment) => String(fulfilment.order) === String(order._id))
  }));
}

const userOwnsOrder = (user, orderId) => Order.exists({ _id: orderId, customer: user._id });

module.exports = {
  publicFilter,
  createRazorpayOrder,
  expireHolds,
  startCheckout,
  recordPayment,
  dispatch,
  markDelivered,
  payoutState,
  customerOrders,
  userOwnsOrder
};
