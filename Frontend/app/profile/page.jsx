"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { MyLooksLink } from "../components/TryOnLink";
import { api, getSession, signOut } from "../lib/session";
import { imageSrc, money } from "../lib/shop";

const reasons = ["Damaged product", "Wrong product received", "Quality concern", "Colour mismatch", "Other"];
const day = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function Parcel({ part, onChange }) {
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const returned = part.returnRequest?.status;
  const canReturn = part.status === "delivered" && !returned && new Date(part.returnUntil) > new Date();

  async function send(path, body) {
    try {
      setMessage((await api(`/api/payments/fulfilments/${part._id}/${path}`, { method: "POST", body })).message);
      setAsking(false);
      onChange();
    } catch (error) {
      setMessage(error.message);
    }
  }

  const steps = ["to_dispatch", "dispatched", "delivered"];
  const reached = part.status === "returned" ? 2 : steps.indexOf(part.status);
  return (
    <div className="sv-parcel">
      {part.items.map((item) => (
        <div className="sv-mini" key={item.code}>
          <img src={imageSrc(item.image)} alt="" />
          <div><b>{item.name}</b><span>{item.code}{item.quantity > 1 ? `, quantity ${item.quantity}` : ""}</span><span>{part.vendor?.shopName ? `Sold by ${part.vendor.shopName}` : "Sold by Sahanvi"}</span></div>
          <b>{money(item.unitPrice * item.quantity)}</b>
        </div>
      ))}
      <ol className="sv-track">{["Packing", "On its way", "Delivered"].map((label, index) => <li key={label} className={index <= reached ? "is-done" : ""} aria-current={index === reached ? "step" : undefined}>{label}</li>)}</ol>
      {part.trackingNumber ? <p>{part.courierName}, tracking number <b>{part.trackingNumber}</b></p> : null}
      {part.status === "dispatched" ? <button type="button" className="sv-btn" onClick={() => window.confirm("Confirm that this parcel has reached you?") && send("received")}>I have received this</button> : null}
      {returned ? <p>{{ requested: `Return requested. If approved, we refund you by ${day(part.refund?.dueBy)}.`, approved: part.refund?.refundedAt ? `Refunded on ${day(part.refund.refundedAt)}.` : `Return approved. Your refund will reach you by ${day(part.refund?.dueBy)}.`, rejected: "Return not approved." }[returned]} {part.returnRequest.note}</p> : null}
      {canReturn && !asking ? <p>Something wrong? You can ask for a return until {new Date(part.returnUntil).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.</p> : null}
      {canReturn && !asking ? <button type="button" className="sv-link" onClick={() => setAsking(true)}>Request a return</button> : null}
      {asking ? (
        <form className="sv-form" onSubmit={(event) => { event.preventDefault(); send("return", Object.fromEntries(new FormData(event.currentTarget))); }}>
          <label>Reason<select name="reasonType" required>{reasons.map((reason) => <option key={reason}>{reason}</option>)}</select></label>
          <label>What happened?<textarea name="reason" rows="3" required /></label>
          <div className="sv-row"><button className="sv-btn" type="submit">Send request</button><button type="button" className="sv-link" onClick={() => setAsking(false)}>Cancel</button></div>
        </form>
      ) : null}
      <p role="status" className="sv-status">{message}</p>
    </div>
  );
}

export default function ProfilePage() {
  const [session, setSession] = useState(null);
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");

  const load = () =>
    api("/api/payments/orders")
      .then(setOrders)
      .catch((problem) => (problem.status === 401 ? signOut("/login?returnTo=/profile") : setError(problem.message)));

  useEffect(() => {
    const current = getSession();
    if (!current) {
      window.location.href = "/login?returnTo=/profile";
      return;
    }
    setSession(current);
    load();
  }, []);

  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title"><h1>My orders</h1>{session ? <p>{session.user.name}, {session.user.email} <button type="button" className="sv-link" onClick={() => signOut()}>Sign out</button></p> : null}{session ? <MyLooksLink /> : null}</div>
        {error ? <div className="sv-empty"><h2>Your orders did not load</h2><p>{error}</p><button type="button" className="sv-btn" onClick={() => { setError(""); load(); }}>Try again</button></div>
          : !orders ? <div className="sv-empty" aria-busy="true"><p>Loading your orders…</p></div>
          : !orders.length ? <div className="sv-empty"><h2>No orders yet</h2><p>When you buy a saree you can follow it here.</p><Link className="sv-btn" href="/new-arrivals">See new arrivals</Link></div>
          : (
            <div className="sv-orders">
              {orders.map((order) => (
                <article className="sv-order" key={order._id}>
                  <header><h2>{order.orderNumber || order.razorpayOrderId}</h2><p>{day(order.createdAt)}, {money(order.total || order.subtotal)}</p></header>
                  {order.paymentStatus === "needs_refund" ? <p className="sv-note">This saree sold out before your payment arrived. We will refund you in full.</p> : null}
                  {order.fulfilments.map((part) => <Parcel key={part._id} part={part} onChange={load} />)}
                  {!order.fulfilments.length ? (
                    <div className="sv-parcel">
                      {order.items.map((item) => <div className="sv-mini" key={item.code || item.name}><img src={imageSrc(item.image)} alt="" /><div><b>{item.name}</b><span>{item.code}</span></div><b>{item.price}</b></div>)}
                      {order.paymentStatus === "paid" ? <p>{order.dispatchStatus === "dispatched" ? `Dispatched with ${order.courierName}, tracking number ${order.trackingNumber}` : "Being packed"}</p> : null}
                    </div>
                  ) : null}
                  <p className="sv-order-address">Delivering to {order.customerName}, {order.address}</p>
                </article>
              ))}
            </div>
          )}
      </main>
      <Footer />
    </div>
  );
}
