const Fulfilment = require("../models/Fulfilment");
const Order = require("../models/Order");
const { razorpay, findOnPayment, UNCLEAR_AFTER_MS } = require("./razorpay");

const REFUND_DAYS = 7;
const refundDueBy = (requestedAt) => new Date(new Date(requestedAt).getTime() + REFUND_DAYS * 24 * 60 * 60 * 1000);

async function recordRefund(fulfilmentId, refund) {
  const open = { _id: fulfilmentId, "refund.refundedAt": null };
  if (refund.status === "processed") {
    await Fulfilment.updateOne(open, { "refund.state": "done", "refund.refundId": refund.id, "refund.refundedAt": new Date(), "refund.error": "" });
  } else if (refund.status === "failed") {
    await Fulfilment.updateOne(open, { "refund.state": "failed", "refund.refundId": refund.id, "refund.error": "Razorpay could not complete the refund." });
  } else {
    await Fulfilment.updateOne({ ...open, "refund.state": { $ne: "failed" } }, { "refund.state": "sent", "refund.refundId": refund.id });
  }
}

// Same protection as payouts: claim, look for an existing refund, then send.
async function sendRefund(fulfilmentId) {
  const claimed = await Fulfilment.findOneAndUpdate(
    { _id: fulfilmentId, "returnRequest.status": "approved", "payout.paidAt": null, "payout.state": { $in: ["", null, "failed"] }, "refund.state": { $in: ["", null, "failed"] } },
    { "refund.state": "sending", "refund.startedAt": new Date(), "refund.error": "" },
    { returnDocument: "after" }
  );
  if (!claimed) return false;

  let asked = false;
  try {
    const { razorpayPaymentId } = await Order.findById(claimed.order);
    let refund = await findOnPayment(razorpayPaymentId, "refunds", fulfilmentId);
    if (!refund || refund.status === "failed") {
      asked = true;
      refund = await razorpay("POST", `/payments/${encodeURIComponent(razorpayPaymentId)}/refund`, {
        amount: (claimed.subtotal + claimed.gst) * 100,
        notes: { fulfilment: String(fulfilmentId), order: claimed.orderNumber }
      });
    }
    await recordRefund(fulfilmentId, refund);
  } catch (error) {
    console.error(`Refund ${fulfilmentId}:`, error.message);
    if (!asked || error.refused) {
      await Fulfilment.updateOne({ _id: fulfilmentId, "refund.state": "sending" }, { "refund.state": "failed", "refund.error": error.message });
    }
  }
  return true;
}

async function checkRefunds() {
  const open = await Fulfilment.find({
    "refund.refundedAt": null,
    "refund.state": { $in: ["sending", "sent"] },
    "refund.startedAt": { $lt: new Date(Date.now() - UNCLEAR_AFTER_MS) }
  }).populate("order", "razorpayPaymentId");
  for (const part of open) {
    try {
      const refund = await findOnPayment(part.order.razorpayPaymentId, "refunds", part._id);
      if (refund) await recordRefund(part._id, refund);
      else await Fulfilment.updateOne({ _id: part._id, "refund.state": "sending" }, { "refund.state": "failed", "refund.error": "The refund did not reach Razorpay. It is safe to try again." });
    } catch (error) {
      console.error(`Refund check ${part._id}:`, error.message);
    }
  }
}

async function handleRefundEvent(refund) {
  const id = refund?.notes?.fulfilment;
  if (!/^[a-f\d]{24}$/i.test(String(id || ""))) return;
  const part = await Fulfilment.findById(id).select("refund");
  if (!part || (part.refund.refundId && part.refund.refundId !== refund.id && refund.status === "failed")) return;
  await recordRefund(id, refund);
}

module.exports = { refundDueBy, sendRefund, checkRefunds, handleRefundEvent };
