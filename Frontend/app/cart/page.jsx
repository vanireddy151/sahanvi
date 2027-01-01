"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { api, getCart, getSession, saveCart, saveSession } from "../lib/session";
import { gstFor, imageSrc, money } from "../lib/shop";
import { states } from "../data/states";

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("The payment window did not load. Check your internet and try again."));
    document.body.appendChild(script);
  });
}

export default function CartPage() {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState(null);
  const [cart, setCart] = useState([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    setSession(getSession());
    const saved = getCart();
    setCart(saved);
    setReady(true);
    // Show today's price and stock. The server checks both again at checkout.
    if (saved.length) {
      api("/api/sarees")
        .then((sarees) => {
          const next = getCart().map((item) => {
            const live = sarees.find((saree) => saree.code === item.code);
            return live ? { ...item, price: live.price, stock: live.stock, quantity: Math.min(item.quantity, live.stock) } : { ...item, stock: 0 };
          });
          setCart(next);
          saveCart(next.map((item) => ({ ...item, stock: item.stock || 1 })));
        })
        .catch(() => {});
    }
  }, []);

  function update(next) {
    setCart(next);
    saveCart(next);
  }

  const gone = cart.filter((item) => item.stock === 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const gst = cart.reduce((sum, item) => sum + gstFor(item), 0);

  async function pay(event) {
    event.preventDefault();
    const delivery = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setStatus("Opening secure payment…");
    try {
      await loadRazorpay();
      const checkout = await api("/api/payments/checkout", {
        method: "POST",
        body: { delivery, items: cart.map(({ code, quantity }) => ({ code, quantity })), retryOf: sessionStorage.getItem("sahanvi-last-try") || "" }
      });
      sessionStorage.setItem("sahanvi-last-try", checkout.order.id);
      if (checkout.total !== subtotal + gst && !window.confirm(`The total is now ${money(checkout.total)}. Continue?`)) {
        setBusy(false);
        setStatus("");
        return;
      }
      new window.Razorpay({
        key: checkout.keyId,
        order_id: checkout.order.id,
        amount: checkout.order.amount,
        currency: checkout.order.currency,
        name: "Sahanvi Handloom Sarees",
        description: `Order ${checkout.orderNumber}`,
        timeout: 900,
        prefill: { name: delivery.name, email: delivery.email, contact: delivery.phone },
        theme: { color: "#74351f" },
        handler: async (payment) => {
          setStatus("Confirming your payment…");
          try {
            const result = await api("/api/payments/verify", { method: "POST", body: payment });
            sessionStorage.removeItem("sahanvi-last-try");
            update([]);
            if (result.token) saveSession(result);
            setDone({ ...result, email: delivery.email });
          } catch (error) {
            setStatus(`${error.message} If money left your account, do not pay again. Contact us with order ${checkout.orderNumber}.`);
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setStatus("Payment was not completed. Your cart is still here.");
          }
        }
      }).open();
    } catch (error) {
      setBusy(false);
      setStatus(error.message);
    }
  }

  if (done) {
    return (
      <div className="sv-page">
        <Header />
        <main className="sv-empty">
          <h1>{done.paymentStatus === "needs_refund" ? "We owe you a refund" : "Thank you for your order"}</h1>
          <p>{done.paymentStatus === "needs_refund"
            ? `Your payment arrived after the saree was sold to someone else. We will refund order ${done.orderNumber} in full.`
            : `Order ${done.orderNumber} is confirmed. We will email the tracking details when it is dispatched.`}</p>
          {done.account === "created" ? <p>We created your account with {done.email}. Open the email we sent you to set a password, so you can sign in again later.</p> : null}
          {done.account === "existing" ? <p>{done.email} already has a Sahanvi account, so we saved this order there. Sign in to follow it.</p> : null}
          <Link className="sv-btn" href={done.account === "existing" ? "/login?returnTo=/profile" : "/profile"}>{done.account === "existing" ? "Sign in" : "View my orders"}</Link>
        </main>
        <Footer />
      </div>
    );
  }

  const user = session?.user;
  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title"><h1>Cart</h1></div>
        {ready && !cart.length ? (
          <div className="sv-empty"><h2>Your cart is empty</h2><p>{status}</p><Link className="sv-btn" href="/new-arrivals">See new arrivals</Link></div>
        ) : (
          <div className="sv-cart">
            <div>
              {cart.map((item) => (
                <article className="sv-line" key={item.code}>
                  <img src={imageSrc(item.image)} alt="" />
                  <div>
                    <h2><Link href={`/product/${encodeURIComponent(item.code)}`}>{item.name}</Link></h2>
                    <p>{item.code}</p>
                    {item.stock === 0 ? <p className="sv-error">No longer available</p> : null}
                    {item.stock > 1 ? (
                      <label className="sv-qty">Quantity <select value={item.quantity} onChange={(event) => update(cart.map((line) => (line.code === item.code ? { ...line, quantity: Number(event.target.value) } : line)))}>{Array.from({ length: Math.min(item.stock, 10) }, (_, index) => <option key={index}>{index + 1}</option>)}</select></label>
                    ) : null}
                    <button type="button" className="sv-link" onClick={() => update(cart.filter((line) => line.code !== item.code))}>Remove</button>
                  </div>
                  <strong>{money(item.price * item.quantity)}</strong>
                </article>
              ))}
            </div>

            <aside className="sv-summary">
              <dl>
                <div><dt>Sarees</dt><dd>{money(subtotal)}</dd></div>
                <div><dt>GST (5%)</dt><dd>{money(gst)}</dd></div>
                <div><dt>Shipping</dt><dd>Free</dd></div>
                <div className="sv-total"><dt>Total</dt><dd>{money(subtotal + gst)}</dd></div>
              </dl>
              {!ready ? null : (
                <form className="sv-form" onSubmit={pay}>
                  <h2>Deliver to</h2>
                  {session ? null : <p>No need to register. We create your account from these details when you pay. <Link className="sv-link" href="/login?returnTo=/cart">Already have an account? Sign in</Link></p>}
                  <label>Full name<input name="name" autoComplete="name" defaultValue={user?.name} required /></label>
                  <label>Email<input name="email" type="email" autoComplete="email" defaultValue={user?.email} required /></label>
                  <label>Mobile number<input name="phone" type="tel" autoComplete="tel" inputMode="numeric" defaultValue={user?.phone} required /></label>
                  <label>House and street<input name="line" autoComplete="street-address" required /></label>
                  <div className="sv-form-pair">
                    <label>City<input name="city" autoComplete="address-level2" required /></label>
                    <label>PIN code<input name="pincode" autoComplete="postal-code" inputMode="numeric" pattern="[1-9][0-9]{5}" title="6-digit PIN code" required /></label>
                  </div>
                  <label>State<select name="state" defaultValue="" required><option value="" disabled>Choose</option>{states.map((state) => <option key={state}>{state}</option>)}</select></label>
                  <button className="sv-btn" type="submit" disabled={busy || gone.length > 0}>Pay {money(subtotal + gst)}</button>
                  {gone.length ? <p className="sv-error">Remove the unavailable saree to continue.</p> : null}
                  <p>Paid securely through Razorpay.</p>
                </form>
              )}
              <p role="status" className="sv-status">{status}</p>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
