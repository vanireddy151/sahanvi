const Fulfilment = require("../models/Fulfilment");
const Order = require("../models/Order");
const Vendor = require("../models/Vendor");
const { razorpay, findOnPayment, UNCLEAR_AFTER_MS } = require("./razorpay");

// Money reaches a seller only when they withdraw it, which opens once the
// saree is delivered and the return period is over.
//
// Razorpay Route sends the seller's share out of the customer's own payment.
// It has no idempotency key for this call, so every payout is claimed in the
// database first, and Razorpay is asked for an existing transfer before a new
// one is made. An unclear result (timeout, 5xx) is never retried blindly.

const isPaid = (status) => ["processed", "reversed", "partially_reversed"].includes(status);

// The only place a transfer's result is saved. Used by the API response, the
// webhook and the checker, in any order.
async function recordTransfer(fulfilmentId, transfer) {
  const unpaid = { _id: fulfilmentId, "payout.paidAt": null };
  if (isPaid(transfer.status)) {
    await Fulfilment.updateOne(unpaid, { "payout.state": "paid", "payout.transferId": transfer.id, "payout.reference": transfer.id, "payout.paidAt": new Date(), "payout.error": "" });
  } else if (transfer.status === "failed") {
    await Fulfilment.updateOne(unpaid, { "payout.state": "failed", "payout.transferId": transfer.id, "payout.error": transfer.error?.description || "Razorpay could not complete the transfer." });
  } else {
    await Fulfilment.updateOne({ ...unpaid, "payout.state": { $ne: "failed" } }, { "payout.state": "sent", "payout.transferId": transfer.id });
  }
}

const payable = () => ({
  vendor: { $ne: null },
  status: "delivered",
  "payout.paidAt": null,
  "payout.releaseAt": { $lte: new Date() },
  "returnRequest.status": { $in: ["", null, "rejected"] }
});

// `from` lists the states this attempt may start from. Only an admin may
// restart a failed one.
async function sendPayout(fulfilmentId, from = ["", null]) {
  const current = await Fulfilment.findById(fulfilmentId);
  const vendor = current?.vendor && (await Vendor.findById(current.vendor));
  if (!vendor?.routeAccountId || !vendor.bank?.verified || vendor.status !== "approved") return false;
  const order = await Order.findById(current.order);
  if (!order?.razorpayPaymentId) return false;

  const claimed = await Fulfilment.findOneAndUpdate(
    { _id: fulfilmentId, ...payable(), "payout.state": { $in: from } },
    { "payout.state": "sending", "payout.startedAt": new Date(), "payout.error": "", "payout.accountLast4": vendor.bank.last4 },
    { returnDocument: "after" }
  );
  if (!claimed) return false;

  let asked = false;
  try {
    let transfer = await findOnPayment(order.razorpayPaymentId, "transfers", fulfilmentId);
    if (!transfer || transfer.status === "failed") {
      asked = true;
      const result = await razorpay("POST", `/payments/${encodeURIComponent(order.razorpayPaymentId)}/transfers`, {
        transfers: [
          {
            account: vendor.routeAccountId,
            amount: claimed.vendorAmount * 100,
            currency: "INR",
            notes: { fulfilment: String(fulfilmentId), order: claimed.orderNumber },
            linked_account_notes: ["order"],
            on_hold: false
          }
        ]
      });
      transfer = result.items[0];
    }
    await recordTransfer(fulfilmentId, transfer);
  } catch (error) {
    console.error(`Payout ${fulfilmentId}:`, error.message);
    // Nothing was sent if the request never went out, or was refused outright.
    // Otherwise it stays "sending" until checkPayouts() finds out.
    if (!asked || error.refused) {
      await Fulfilment.updateOne({ _id: fulfilmentId, "payout.state": "sending" }, { "payout.state": "failed", "payout.error": error.message });
    }
  }
  return true;
}

// Everything the seller has available. With a Razorpay account it is sent at
// once; otherwise it becomes a request the admin pays from the bank.
async function withdraw(vendor) {
  const available = await Fulfilment.find({ ...payable(), vendor: vendor._id, "payout.state": { $in: ["", null] }, "payout.requestedAt": null }).select("vendorAmount");
  let amount = 0;
  for (const part of available) {
    const requested = await Fulfilment.updateOne({ ...payable(), _id: part._id, "payout.requestedAt": null }, { "payout.requestedAt": new Date() });
    if (!requested.modifiedCount) continue;
    amount += part.vendorAmount;
    if (vendor.routeAccountId) await sendPayout(part._id);
  }
  return amount;
}

async function checkPayouts() {
  const open = await Fulfilment.find({
    "payout.paidAt": null,
    "payout.state": { $in: ["sending", "sent"] },
    "payout.startedAt": { $lt: new Date(Date.now() - UNCLEAR_AFTER_MS) }
  }).populate("order", "razorpayPaymentId");
  for (const part of open) {
    try {
      const transfer = await findOnPayment(part.order.razorpayPaymentId, "transfers", part._id);
      if (transfer) await recordTransfer(part._id, transfer);
      else await Fulfilment.updateOne({ _id: part._id, "payout.state": "sending" }, { "payout.state": "failed", "payout.error": "The transfer did not reach Razorpay. It is safe to try again." });
    } catch (error) {
      console.error(`Payout check ${part._id}:`, error.message);
    }
  }
}

async function handleTransferEvent(transfer) {
  const id = transfer?.notes?.fulfilment;
  if (!/^[a-f\d]{24}$/i.test(String(id || ""))) return;
  // A late "failed" for an old attempt must not overwrite the current one.
  const part = await Fulfilment.findById(id).select("payout");
  if (!part || (part.payout.transferId && part.payout.transferId !== transfer.id && transfer.status === "failed")) return;
  await recordTransfer(id, transfer);
}

module.exports = { withdraw, sendPayout, checkPayouts, handleTransferEvent };
