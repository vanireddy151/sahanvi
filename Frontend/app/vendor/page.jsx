"use client";

import { useEffect, useState } from "react";
import { Dashboard, DispatchForm, Pill, day, useSection } from "../components/Dashboard";
import { BandList } from "../components/CommissionBands";
import OrderLabel, { OrderSearch, orderMatches } from "../components/OrderLabel";
import SareeForm from "../components/SareeForm";
import SellerFields, { readSeller } from "../components/SellerFields";
import { api, getSession, signOut } from "../lib/session";
import { imageSrc, money } from "../lib/shop";

const keys = ["orders", "sarees", "payments", "shop"];

export default function VendorPage() {
  const [vendor, setVendor] = useState(null);
  const [sarees, setSarees] = useState([]);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [find, setFind] = useState("");
  const section = useSection(keys);

  async function load() {
    try {
      const [me, mySarees, myOrders] = await Promise.all([api("/api/vendors/me"), api("/api/vendors/me/sarees"), api("/api/vendors/me/orders")]);
      setVendor(me);
      setSarees(mySarees);
      setOrders(myOrders);
      setError("");
    } catch (problem) {
      if (problem.status === 401) signOut("/login?returnTo=/vendor");
      else if (problem.status === 403) window.location.href = "/sell";
      else setError(problem.message);
    }
  }

  useEffect(() => {
    if (getSession()) load();
    else window.location.href = "/login?returnTo=/vendor";
  }, []);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(timer);
  }, [message]);

  async function act(path, options, success) {
    try {
      const result = await api(path, options);
      setMessage(success || result.message);
      await load();
      return true;
    } catch (problem) {
      setMessage(problem.message);
      return false;
    }
  }

  if (error) return <div className="sv-empty"><h1>Your dashboard did not load</h1><p>{error}</p><button type="button" className="sv-btn" onClick={load}>Try again</button></div>;
  if (!vendor) return <div className="sv-empty" aria-busy="true"><p>Loading your dashboard…</p></div>;

  const approved = vendor.status === "approved";
  const toSend = orders.filter((order) => order.status === "to_dispatch");
  const foundOrders = orders.filter((order) => orderMatches(find, { ...order.order, orderNumber: order.orderNumber }, [order]));
  const owed = (...states) => orders.filter((order) => states.includes(order.payoutState)).reduce((sum, order) => sum + order.vendorAmount, 0);

  async function saveSaree(form) {
    await api(`/api/vendors/me/sarees${form._id ? `/${form._id}` : ""}`, { method: form._id ? "PUT" : "POST", body: form });
    setEditing(null);
    setMessage("Sent for review. It goes live once Sahanvi approves it.");
    load();
  }

  return (
    <Dashboard name={vendor.shopName} role="Seller" active={section} message={message}
      sections={[["orders", "Orders", toSend.length], ["sarees", "My sarees"], ["payments", "Payments"], ["shop", "Shop and bank"]]}>
      {!approved ? (
        <div className="sv-note">
          <b>{{ pending: "We are checking your application.", rejected: "Your application was not approved.", suspended: "Your shop is paused." }[vendor.status]}</b>{" "}
          {vendor.statusNote || (vendor.status === "pending" ? "We may call you on your mobile number. You can add sarees once you are approved." : "Call us on +91 91605 59999 to talk about it.")}{" "}
          {vendor.status === "rejected" ? <a className="sv-link" href="/sell#apply">Correct and send again</a> : null}
        </div>
      ) : !vendor.bank?.last4 ? <div className="sv-note">Add your <a className="sv-link" href="#shop">bank details</a> so we can pay you.</div> : null}

      {section === "orders" ? (
        <>
          <h1>Orders</h1>
          {!orders.length ? <div className="sv-empty"><h2>No orders yet</h2><p>When someone buys your saree, their address and a dispatch form appear here.</p></div> : <><OrderSearch value={find} onChange={setFind} found={foundOrders.length} />{foundOrders.map((order) => (
            <article className="sv-job" key={order._id}>
              <header><h2>{order.orderNumber}</h2><span>{day(order.createdAt)}</span><Pill value={order.status} /></header>
              <div className="sv-job-body">
                <div>{order.items.map((item) => <div className="sv-mini" key={item.code}><img src={imageSrc(item.image)} alt="" /><div><b>{item.name}</b><span>{item.code}, quantity {item.quantity}</span></div></div>)}</div>
                <div><h3>Send to</h3><p>{order.order?.customerName}<br />{order.order?.address}<br /><a href={`tel:${order.order?.customerPhone}`}>{order.order?.customerPhone}</a></p></div>
                <div><h3>We pay you</h3><p className="sv-amount">{money(order.vendorAmount)}</p><p>{money(order.subtotal)} less {money(order.commission)} service fee, plus {money(order.gst)} GST for you to pay</p></div>
              </div>
              {order.status === "to_dispatch" ? <p>Pack it in Sahanvi&apos;s packing style and seal the parcel well. Print the label and stick it on the parcel, or write the label number on it. The customer records a video while opening it.</p> : null}
              <OrderLabel part={order} seller={vendor} to={{ name: order.order?.customerName, address: order.order?.address, phone: order.order?.customerPhone }} />
              {order.status === "to_dispatch" ? <DispatchForm onSubmit={(body) => act(`/api/vendors/me/orders/${order._id}/dispatch`, { method: "POST", body })} /> : <p>{order.courierName}, tracking number <b>{order.trackingNumber}</b></p>}
            </article>
          ))}</>}
        </>
      ) : null}

      {section === "sarees" ? (
        editing ? (
          <><h1>{editing._id ? "Edit saree" : "Add a saree"}</h1><SareeForm key={editing._id || "new"} saree={editing} uploadPath="/api/vendors/me/upload-image" onSave={saveSaree} onCancel={() => setEditing(null)} /></>
        ) : (
          <>
            <div className="sv-heading"><h1>My sarees</h1>{approved ? <button type="button" className="sv-btn" onClick={() => setEditing({})}>Add a saree</button> : null}</div>
            {!sarees.length ? <div className="sv-empty"><h2>No sarees yet</h2><p>{approved ? "Add your first saree. Photos from your phone are fine." : "You can add sarees once your shop is approved."}</p></div> : (
              <div className="sv-stock">
                {sarees.map((saree) => (
                  <article key={saree._id}>
                    <img src={imageSrc(saree.imageUrl)} alt="" />
                    <div><b>{saree.name}</b><span>{saree.code}, {saree.type}</span>{saree.reviewNote ? <span className="sv-error">{saree.reviewNote}</span> : null}</div>
                    <Pill {...(saree.reviewStatus !== "approved" ? { value: saree.reviewStatus } : saree.availability === "hidden" ? { value: "hidden" } : saree.stock < 1 ? { value: "sold out" } : { value: "live", label: "On sale" })} />
                    <form key={`${saree.price}-${saree.stock}`} className="sv-inline" onSubmit={(event) => { event.preventDefault(); act(`/api/vendors/me/sarees/${saree._id}`, { method: "PATCH", body: Object.fromEntries(new FormData(event.currentTarget)) }, "Price and stock saved."); }}>
                      <label>Price<input name="price" defaultValue={saree.price} inputMode="numeric" size="7" required /></label>
                      <label>Stock<input name="stock" type="number" min="0" defaultValue={saree.stock} required /></label>
                      <button className="sv-btn sv-btn-quiet" type="submit" disabled={!approved}>Save</button>
                    </form>
                    {approved ? <div className="sv-row"><button type="button" className="sv-link" onClick={() => setEditing(saree)}>Edit</button><button type="button" className="sv-link" onClick={() => act(`/api/vendors/me/sarees/${saree._id}`, { method: "PATCH", body: { availability: saree.availability === "hidden" ? "available" : "hidden" } }, "Saved.")}>{saree.availability === "hidden" ? "Show" : "Hide"}</button></div> : null}
                  </article>
                ))}
              </div>
            )}
          </>
        )
      ) : null}

      {section === "payments" ? (
        <>
          <h1>Payments</h1>
          <dl className="sv-figures">
            <div><dt>Available to withdraw</dt><dd>{money(owed("ready"))}</dd></div>
            <div><dt>Waiting for delivery or returns</dt><dd>{money(owed("awaiting_dispatch", "awaiting_delivery", "return_window", "on_hold"))}</dd></div>
            <div><dt>On its way to your bank</dt><dd>{money(owed("requested", "sending", "failed"))}</dd></div>
            <div><dt>Paid to you</dt><dd>{money(owed("paid"))}</dd></div>
          </dl>
          <button type="button" className="sv-btn sv-withdraw" disabled={!owed("ready") || !vendor.bank?.verified || !approved || withdrawing} onClick={async () => {
            if (!window.confirm(`Withdraw ${money(owed("ready"))} to your account ending ${vendor.bank.last4}?`)) return;
            setWithdrawing(true);
            await act("/api/vendors/me/withdraw", { method: "POST" });
            setWithdrawing(false);
          }}>{withdrawing ? "Requesting…" : `Withdraw ${money(owed("ready"))}`}</button>
          {!vendor.bank?.last4 ? <p>Add your <a className="sv-link" href="#shop">bank details</a> to withdraw.</p> : !vendor.bank.verified ? <p>You can withdraw once Sahanvi has verified your bank account.</p> : null}
          <p>You can withdraw once the saree is delivered and the customer's 1-day return period is over.</p>
          <p>Each payment includes the GST the customer paid. You pay that GST to the government.</p>
          <h2>Your service fee, by saree price</h2>
          <BandList bands={vendor.commissionBands} />
          {orders.length ? (
            <div className="sv-tablewrap"><table><thead><tr><th>Order</th><th>Sale</th><th>Service fee</th><th>GST</th><th>We pay you</th><th>Status</th></tr></thead>
              <tbody>{orders.map((order) => <tr key={order._id}><td>{order.orderNumber}</td><td>{money(order.subtotal)}</td><td>{money(order.commission)}<small>{[...new Set(order.items.map((item) => `${item.commissionRate}%`))].join(", ")}</small></td><td>{money(order.gst)}</td><td><b>{money(order.vendorAmount)}</b></td><td><Pill value={order.payoutState} label={{ failed: "Delayed, we are on it", ready: "Available" }[order.payoutState]} />{order.payout?.paidAt ? <small>{day(order.payout.paidAt)}, reference {order.payout.reference}, account ending {order.payout.accountLast4}</small> : order.payoutState === "return_window" ? <small>Available after {new Date(order.payout.releaseAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</small> : null}</td></tr>)}</tbody></table></div>
          ) : <div className="sv-empty"><p>Your earnings from each order will be listed here.</p></div>}
        </>
      ) : null}

      {section === "shop" ? (
        <>
          <h1>Shop and bank</h1>
          <div className="sv-twoforms">
            <form className="sv-form" onSubmit={(event) => { event.preventDefault(); act("/api/vendors/me", { method: "PUT", body: readSeller(event.currentTarget) }, "Shop details saved."); }}>
              <h2>Shop details</h2><SellerFields value={vendor} /><button className="sv-btn" type="submit">Save shop details</button>
            </form>
            <form className="sv-form" autoComplete="off" onSubmit={async (event) => { event.preventDefault(); const form = event.currentTarget; if (await act("/api/vendors/me/bank", { method: "PUT", body: Object.fromEntries(new FormData(form)) }, "Bank details saved. We will verify them before your next payment.")) form.reset(); }}>
              <h2>Bank account</h2>
              {vendor.bank?.last4 ? <p>{vendor.bank.accountHolder}, account ending <b>{vendor.bank.last4}</b>, {vendor.bank.ifsc} <Pill value={vendor.bank.verified ? "approved" : "pending"} label={vendor.bank.verified ? "Verified" : "Being verified"} /></p> : <p>We pay you into this account.</p>}
              <label>Account holder's name<input name="accountHolder" required /></label>
              <label>Account number<input name="accountNumber" inputMode="numeric" required /></label>
              <label>IFSC code<input name="ifsc" maxLength={11} required /></label>
              <button className="sv-btn" type="submit">{vendor.bank?.last4 ? "Change bank account" : "Save bank account"}</button>
              <small>Your account number is stored encrypted. Sahanvi will never ask for your PIN or OTP.</small>
            </form>
          </div>
        </>
      ) : null}
    </Dashboard>
  );
}
