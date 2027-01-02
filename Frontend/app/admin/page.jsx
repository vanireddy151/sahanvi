"use client";

import { useEffect, useState } from "react";
import { Dashboard, DispatchForm, Pill, day, useSection } from "../components/Dashboard";
import { BandEditor, BandList } from "../components/CommissionBands";
import { checks } from "../data/application";
import OrderLabel, { OrderSearch, orderMatches } from "../components/OrderLabel";
import SareeForm from "../components/SareeForm";
import Ads from "../components/marketing/Ads";
import Leads, { isDue } from "../components/marketing/Leads";
import Planner from "../components/marketing/Planner";
import { compressImage } from "../lib/imageCompression";
import { api, getSession, signOut } from "../lib/session";
import { imageSrc, money } from "../lib/shop";

const keys = ["orders", "leads", "planner", "ads", "payouts", "sarees", "sellers", "messages", "diaries"];

export default function AdminPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(null);
  const [bank, setBank] = useState(null);
  const [bandsFor, setBandsFor] = useState("");
  const [query, setQuery] = useState("");
  const [find, setFind] = useState("");
  const [adStart, setAdStart] = useState(null);
  const section = useSection(keys);

  async function load() {
    try {
      const [orders, sarees, sellers, messages, diaries, commission, leads] = await Promise.all([api("/api/admin/orders"), api("/api/admin/sarees"), api("/api/admin/vendors"), api("/api/inquiries"), api("/api/testimonials"), api("/api/admin/commission"), api("/api/marketing/leads").catch((problem) => { if (problem.status === 404) return []; throw problem; })]);
      setData({ orders, sarees, sellers, messages, diaries, commission, leads });
      setError("");
    } catch (problem) {
      if (problem.status === 401) signOut("/login?returnTo=/admin");
      else setError(problem.message);
    }
  }

  useEffect(() => {
    if (getSession()?.user.role === "admin") load();
    else window.location.href = "/login?returnTo=/admin";
  }, []);

  useEffect(() => setBank(null), [section]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(timer);
  }, [message]);

  async function act(path, body, method = "POST", success) {
    try {
      const result = await api(path, { method, body });
      setMessage(success || result.message || "Saved.");
      await load();
      return true;
    } catch (problem) {
      setMessage(problem.message);
      return false;
    }
  }

  if (error) return <div className="sv-empty"><h1>Admin did not load</h1><p>{error}</p><button type="button" className="sv-btn" onClick={load}>Try again</button></div>;
  if (!data) return <div className="sv-empty" aria-busy="true"><p>Loading admin…</p></div>;

  const parts = data.orders.flatMap((order) => order.fulfilments.map((part) => ({ ...part, parent: order })));
  const refundOpen = (part) => part.returnRequest?.status === "approved" && ["", "failed"].includes(part.refund?.state || "");
  const payouts = parts.filter((part) => part.vendor);
  const ready = payouts.filter((part) => ["requested", "failed"].includes(part.payoutState));
  const needsAction = data.orders.filter((order) => order.paymentStatus !== "paid" || order.fulfilments.some((part) => (!part.vendor && part.status === "to_dispatch") || part.returnRequest?.status === "requested" || refundOpen(part)) || (!order.fulfilments.length && order.dispatchStatus !== "dispatched"));
  const forSale = data.sarees.filter((saree) => saree.reviewStatus !== "pending" && saree.reviewStatus !== "rejected" && saree.stock > 0);
  const toReview = data.sarees.filter((saree) => saree.reviewStatus === "pending");
  const applied = data.sellers.filter((seller) => seller.status === "pending");
  const shown = data.sarees.filter((saree) => [saree.name, saree.code, saree.type, saree.vendor?.shopName].join(" ").toLowerCase().includes(query.toLowerCase())).sort((a, b) => (b.reviewStatus === "pending") - (a.reviewStatus === "pending"));
  const foundOrders = data.orders.filter((order) => orderMatches(find, order, order.fulfilments));
  const total = (list, value) => list.reduce((sum, item) => sum + value(item), 0);

  async function saveSaree(form) {
    await api("/api/sarees", { method: form._id ? "PUT" : "POST", body: form });
    setEditing(null);
    setMessage("Saree saved.");
    load();
  }

  async function showBank(seller) {
    try {
      setBank({ id: seller._id, ...(await api(`/api/admin/vendors/${seller._id}/bank`)) });
    } catch (problem) {
      setMessage(problem.message);
    }
  }

  async function saveBands(seller, commissionBands) {
    const saved = seller
      ? await act(`/api/admin/vendors/${seller._id}`, { commissionBands }, "PATCH", `Service fee saved for ${seller.shopName}. It applies to new orders.`)
      : await act("/api/admin/commission", { bands: commissionBands }, "PUT", "Standard service fee saved. It applies to new orders.");
    if (saved) setBandsFor("");
  }

  function sendBack(saree) {
    const reviewNote = window.prompt("What should the seller change?");
    if (reviewNote) act(`/api/admin/sarees/${saree._id}`, { reviewStatus: "rejected", reviewNote }, "PATCH", "Sent back to the seller.");
  }

  function setStatus(seller, status) {
    const statusNote = status === "approved" ? "" : window.prompt(`Reason the seller will see (${status}):`);
    if (statusNote || status === "approved") act(`/api/admin/vendors/${seller._id}`, { status, statusNote }, "PATCH", `${seller.shopName} is now ${status}.`);
  }

  const bankDetails = (seller) =>
    bank?.id === seller._id ? (
      <div className="sv-note">
        {bank.pan ? <>PAN <b>{bank.pan}</b>, {seller.application?.panName}<br /></> : null}
        {bank.panCard ? <><a className="sv-link" href={bank.panCard} target="_blank" rel="noopener noreferrer">Open PAN card photo</a><br /></> : null}
        {bank.bankProof ? <><a className="sv-link" href={bank.bankProof} target="_blank" rel="noopener noreferrer">Open cheque or passbook photo</a><br /></> : null}
        <b>{bank.accountHolder}</b><br />Account {bank.accountNumber}<br />IFSC {bank.ifsc}<br />
        {bank.verified ? "Verified" : <button type="button" className="sv-btn" onClick={async () => { if (await act(`/api/admin/vendors/${seller._id}/bank/verify`, { updatedAt: bank.updatedAt }, "POST", "Bank account verified.")) setBank(null); }}>I have checked this account</button>}
      </div>
    ) : <button type="button" className="sv-link" onClick={() => showBank(seller)}>Show PAN and bank details</button>;

  return (
    <Dashboard name="Sahanvi" role="Admin" active={section} message={message}
      sections={[["orders", "Orders", needsAction.length], ["leads", "Sales leads", data.leads.filter((lead) => lead.status === "new" || isDue(lead)).length], ["planner", "Post planner"], ["ads", "Ads"], ["payouts", "Seller payouts", ready.length], ["sarees", "Sarees", toReview.length], ["sellers", "Sellers", applied.length], ["messages", "Messages"], ["diaries", "Client diaries"]]}>

      {section === "orders" ? (
        <>
          <h1>Orders</h1>
          <dl className="sv-figures">
            <div><dt>Orders</dt><dd>{data.orders.length}</dd></div>
            <div><dt>Collected from customers</dt><dd>{money(total(data.orders, (order) => order.total || order.subtotal))}</dd></div>
            <div><dt>Service fees earned</dt><dd>{money(total(payouts.filter((part) => part.payoutState !== "cancelled"), (part) => part.commission))}</dd></div>
          </dl>
          {!data.orders.length ? <div className="sv-empty"><h2>No orders yet</h2></div> : <><OrderSearch value={find} onChange={setFind} found={foundOrders.length} />{foundOrders.map((order) => (
            <article className="sv-job" key={order._id}>
              <header><h2>{order.orderNumber || order.razorpayOrderId}</h2><span>{day(order.createdAt)}</span><b>{money(order.total || order.subtotal)}</b>{order.paymentStatus !== "paid" ? <Pill value={order.paymentStatus} /> : null}</header>
              <p>{order.customerName}, <a href={`tel:${order.customerPhone}`}>{order.customerPhone}</a>, {order.address}</p>
              {order.paymentStatus === "needs_refund" ? <p className="sv-note">The saree was sold before this payment arrived. Refund payment <b>{order.razorpayPaymentId}</b> in your Razorpay dashboard.</p> : null}
              {order.fulfilments.map((part) => (
                <div className="sv-part" key={part._id}>
                  <div className="sv-row"><b>{part.vendor?.shopName || "Sahanvi stock"}</b><Pill value={part.status} /></div>
                  {part.items.map((item) => <div className="sv-mini" key={item.code}><img src={imageSrc(item.image)} alt="" /><div><b>{item.name}</b><span>{item.code}, quantity {item.quantity}</span></div><b>{money(item.unitPrice * item.quantity)}</b></div>)}
                  <OrderLabel part={part} seller={part.vendor} to={{ name: order.customerName, address: order.address, phone: order.customerPhone }} />
                  {part.trackingNumber ? <p>{part.courierName}, tracking number <b>{part.trackingNumber}</b></p> : null}
                  {part.status === "to_dispatch" && !part.vendor ? <DispatchForm onSubmit={(body) => act(`/api/admin/fulfilments/${part._id}/dispatch`, body)} /> : null}
                  {part.status === "dispatched" ? <button type="button" className="sv-btn sv-btn-quiet" onClick={() => window.confirm("Have you checked with the courier that this was delivered? This starts the seller's payout.") && act(`/api/admin/fulfilments/${part._id}/delivered`)}>Mark as delivered</button> : null}
                  {part.returnRequest?.status ? (
                    <div className="sv-note"><b>Return {part.returnRequest.status}: {part.returnRequest.reasonType}</b><br />{part.returnRequest.reason}
                      {part.returnRequest.video?.id ? <div><button type="button" className="sv-btn sv-btn-quiet" onClick={() => api(`/api/admin/fulfilments/${part._id}/return-video`).then(({ url }) => { window.location.href = url; }).catch((error) => window.alert(error.message))}>Get the opening video</button></div> : <p>No opening video was sent.</p>}
                      {part.returnRequest.status === "requested" ? <div className="sv-row"><button type="button" className="sv-btn" onClick={() => window.confirm("Have you watched the opening video? Approve this return? The seller will not be paid for it, and you then refund the customer.") && act(`/api/admin/fulfilments/${part._id}/return`, { decision: "approved" })}>Approve return</button><button type="button" className="sv-link" onClick={() => { const note = window.prompt("Reason the customer will see:"); if (note) act(`/api/admin/fulfilments/${part._id}/return`, { decision: "rejected", note }); }}>Reject</button></div> : null}
                      {part.refund?.dueBy && !part.refund.refundedAt && part.returnRequest.status !== "rejected" ? <p className={new Date(part.refund.dueBy) < new Date() ? "sv-error" : ""}><b>Refund by {day(part.refund.dueBy)}</b></p> : null}
                      {part.refund?.error ? <p className="sv-error">{part.refund.error}</p> : null}
                      {refundOpen(part) ? <div><button type="button" className="sv-btn" onClick={() => window.confirm(`Refund ${money(part.subtotal + part.gst)} to ${order.customerName} now? Check that the saree has come back to you.`) && act(`/api/admin/fulfilments/${part._id}/refund`)}>Refund {money(part.subtotal + part.gst)}</button></div> : null}
                      {["sending", "sent"].includes(part.refund?.state) ? <p>Refund is being sent.</p> : null}
                      {part.refund?.refundedAt ? <p>Refunded {money(part.subtotal + part.gst)} on {day(part.refund.refundedAt)}, {part.refund.refundId}</p> : null}
                    </div>
                  ) : null}
                </div>
              ))}
              {!order.fulfilments.length && order.paymentStatus === "paid" ? (
                <div className="sv-part">{order.items.map((item) => <div className="sv-mini" key={item.code || item.name}><img src={imageSrc(item.image)} alt="" /><div><b>{item.name}</b><span>{item.code}</span></div><b>{item.price}</b></div>)}
                  {order.dispatchStatus === "dispatched" ? <p>{order.courierName}, tracking number <b>{order.trackingNumber}</b></p> : <DispatchForm onSubmit={(body) => act(`/api/admin/orders/${order._id}/dispatch`, body)} />}</div>
              ) : null}
            </article>
          ))}</>}
        </>
      ) : null}

      {section === "payouts" ? (
        <>
          <h1>Seller payouts</h1>
          <p>Sellers withdraw their money after delivery and the 1-day return period. Sellers with a Razorpay account ID are paid at once. Pay the others from your bank and enter the UTR number here.</p>
          <dl className="sv-figures">
            <div><dt>Withdrawals to pay</dt><dd>{money(total(ready, (part) => part.vendorAmount))}</dd></div>
            <div><dt>Not withdrawn yet</dt><dd>{money(total(payouts.filter((part) => ["awaiting_dispatch", "awaiting_delivery", "return_window", "on_hold", "ready", "sending"].includes(part.payoutState)), (part) => part.vendorAmount))}</dd></div>
            <div><dt>Paid</dt><dd>{money(total(payouts.filter((part) => part.payoutState === "paid"), (part) => part.vendorAmount))}</dd></div>
          </dl>
          {!payouts.length ? <div className="sv-empty"><p>Payouts appear here when a seller's saree is bought.</p></div> : [...ready, ...payouts.filter((part) => !ready.includes(part))].map((part) => (
            <article className="sv-job" key={part._id}>
              <header><h2>{part.vendor.shopName}</h2><span>{part.orderNumber}</span><Pill value={part.payoutState} /></header>
              <div className="sv-job-body">
                <div><h3>Pay seller</h3><p className="sv-amount">{money(part.vendorAmount)}</p></div>
                <div><h3>How it is worked out</h3><p>Sale {money(part.subtotal)}<br />Service fee ({[...new Set(part.items.map((item) => `${item.commissionRate}%`))].join(", ")}): {money(part.commission)}<br />GST, passed to seller: {money(part.gst)}</p></div>
                <div><h3>Bank</h3>{part.vendor.bank?.last4 ? <><p>Account ending {part.vendor.bank.last4} <Pill value={part.vendor.bank.verified ? "approved" : "pending"} label={part.vendor.bank.verified ? "Verified" : "Not verified"} /></p>{ready.includes(part) ? bankDetails(part.vendor) : null}</> : <p>Not added yet</p>}</div>
              </div>
              {part.payoutState === "failed" ? <p className="sv-note">{part.payout.error}</p> : null}
              {ready.includes(part) && part.vendor.bank?.verified && part.vendor.routeAccountId ? <div><button type="button" className="sv-btn" onClick={() => window.confirm(`Send ${money(part.vendorAmount)} to ${part.vendor.shopName} through Razorpay now? Check that you have not already paid this from your bank.`) && act(`/api/admin/fulfilments/${part._id}/send-payout`)}>{part.payoutState === "failed" ? "Try again" : "Pay through Razorpay"}</button></div> : null}
              {ready.includes(part) && part.vendor.bank?.verified ? (
                <form className="sv-inline" onSubmit={(event) => { event.preventDefault(); const { reference } = Object.fromEntries(new FormData(event.currentTarget)); if (window.confirm(`Record ${money(part.vendorAmount)} as paid to ${part.vendor.shopName}? This cannot be undone.`)) act(`/api/admin/fulfilments/${part._id}/payout`, { reference }); }}>
                  <label>Bank transfer reference (UTR)<input name="reference" required /></label><button className="sv-btn" type="submit">Record payment</button>
                </form>
              ) : null}
              {part.payout?.paidAt ? <p>Paid {day(part.payout.paidAt)}, reference {part.payout.reference}, account ending {part.payout.accountLast4}</p> : null}
            </article>
          ))}
        </>
      ) : null}

      {section === "sarees" ? (
        editing ? (
          <><h1>{editing._id ? "Edit saree" : "Add a saree"}</h1><SareeForm key={editing._id || "new"} isAdmin saree={editing} uploadPath="/api/sarees/upload-image" onSave={saveSaree} onCancel={() => setEditing(null)} /></>
        ) : (
          <>
            <div className="sv-heading"><h1>Sarees</h1><button type="button" className="sv-btn" onClick={() => setEditing({})}>Add a saree</button></div>
            <input className="sv-find" type="search" placeholder="Find by name, code, type or seller" aria-label="Find a saree" value={query} onChange={(event) => setQuery(event.target.value)} />
            <div className="sv-stock">
              {shown.map((saree) => (
                <article key={saree._id}>
                  <img src={imageSrc(saree.imageUrl)} alt="" />
                  <div><b>{saree.name}</b><span>{saree.code}, {saree.type}</span><span>{saree.vendor?.shopName || "Sahanvi stock"}</span></div>
                  <Pill {...(saree.reviewStatus && saree.reviewStatus !== "approved" ? { value: saree.reviewStatus } : saree.availability !== "available" ? { value: saree.availability } : saree.stock < 1 ? { value: "sold out" } : { value: "live", label: "On sale" })} />
                  <span>{money(saree.price)}, {saree.stock} in stock</span>
                  <div className="sv-row">
                    {saree.reviewStatus === "pending" ? <><button type="button" className="sv-btn" onClick={() => act(`/api/admin/sarees/${saree._id}`, { reviewStatus: "approved" }, "PATCH", "Approved and on sale.")}>Approve</button><button type="button" className="sv-link" onClick={() => sendBack(saree)}>Send back</button></> : null}
                    <button type="button" className="sv-link" onClick={() => setEditing(saree)}>{saree.reviewStatus === "pending" ? "View" : "Edit"}</button>
                    <button type="button" className="sv-link" onClick={() => act(`/api/admin/sarees/${saree._id}`, { availability: saree.availability === "available" ? "hidden" : "available" }, "PATCH")}>{saree.availability === "available" ? "Hide" : "Show"}</button>
                  </div>
                </article>
              ))}
            </div>
            {!shown.length ? <div className="sv-empty"><p>{query ? "No saree matches that." : "No sarees yet."}</p></div> : null}
          </>
        )
      ) : null}

      {section === "sellers" ? (
        <>
          <h1>Sellers</h1>
          <section className="sv-job">
            <header><h2>Standard service fee, by saree price</h2>{bandsFor !== "standard" ? <button type="button" className="sv-btn sv-btn-quiet" onClick={() => setBandsFor("standard")}>Change</button> : null}</header>
            {bandsFor === "standard" ? <BandEditor bands={data.commission} onSave={(bands) => saveBands(null, bands)} onCancel={() => setBandsFor("")} /> : <BandList bands={data.commission} />}
            <p>Used for every seller unless you set a different service fee for them below.</p>
          </section>
          {!data.sellers.length ? <div className="sv-empty"><h2>No sellers yet</h2><p>Share your page sahanvi.com/sell with weavers. Their applications arrive here.</p></div> : [...applied, ...data.sellers.filter((seller) => seller.status !== "pending")].map((seller) => (
            <article className="sv-job" key={seller._id}>
              <header><h2>{seller.shopName}</h2><span>Applied {day(seller.createdAt)}</span><Pill value={seller.status} label={seller.status === "rejected" ? "Rejected" : undefined} /></header>
              <div className="sv-job-body">
                <div><h3>Contact</h3><p>{seller.contactName}<br /><a href={`tel:${seller.phone}`}>{seller.phone}</a><br />{seller.user?.email}</p></div>
                <div><h3>Craft and pickup</h3><p>{seller.craft || "Craft not given"}<br />{seller.pickupAddress.line}, {seller.pickupAddress.city}, {seller.pickupAddress.state} {seller.pickupAddress.pincode}<br />GSTIN: {seller.gstin || "none"}</p></div>
                <div><h3>PAN and bank</h3>{seller.application?.panLast4 ? <p>PAN ending {seller.application.panLast4}</p> : null}{seller.bank?.last4 ? <><p>Account ending {seller.bank.last4} <Pill value={seller.bank.verified ? "approved" : "pending"} label={seller.bank.verified ? "Verified" : "Not verified"} /></p>{bankDetails(seller)}</> : <p>Not added yet</p>}</div>
              </div>
              {seller.application?.businessType ? (
                <details className="sv-part" open={seller.status === "pending"}>
                  <summary>Application details</summary>
                  <dl className="sv-specs">
                    {[
                      ["Business", `${seller.application.businessType}, ${seller.application.years} years`],
                      ["Sarees from", seller.application.source],
                      ["Kind", seller.application.kinds.join(", ")],
                      ["Saree types", seller.application.sareeTypes.join(", ")],
                      ["Price range", `${money(seller.application.lowestPrice)} to ${money(seller.application.highestPrice)}`],
                      ["Each month", `${seller.application.monthlyStock} sarees`],
                      ["Weaver card", seller.application.weaverCard || "Not given"],
                      ["Silk or Handloom Mark", seller.application.markNumber || "Not given"],
                      ["About", seller.about || "Not given"]
                    ].map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}
                    {seller.application.link ? <div><dt>Link</dt><dd><a className="sv-link" href={seller.application.link} target="_blank" rel="noopener noreferrer">{seller.application.link}</a></dd></div> : null}
                  </dl>
                  <div className="sv-samples">{seller.application.samplePhotos.map((url, index) => <a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={`Sample saree ${index + 1}`} /></a>)}</div>
                </details>
              ) : null}
              {seller.status === "pending" ? (
                <div className="sv-part">
                  <h3>Check before you approve</h3>
                  <div className="sv-checklist">
                    {checks.map(([key, label]) => <label key={key}><input type="checkbox" checked={seller.checks.includes(key)} onChange={() => act(`/api/admin/vendors/${seller._id}`, { checks: seller.checks.includes(key) ? seller.checks.filter((item) => item !== key) : [...seller.checks, key] }, "PATCH")} />{label}</label>)}
                    <label><input type="checkbox" checked={Boolean(seller.bank?.verified)} disabled />The bank account matches the cheque or passbook. Tick this with the button under &quot;Show PAN and bank details&quot;.</label>
                  </div>
                </div>
              ) : null}
              <form className="sv-inline" key={seller.routeAccountId} onSubmit={(event) => { event.preventDefault(); act(`/api/admin/vendors/${seller._id}`, Object.fromEntries(new FormData(event.currentTarget)), "PATCH", "Razorpay account saved."); }}>
                <label>Razorpay account ID, for instant withdrawals<input name="routeAccountId" defaultValue={seller.routeAccountId} placeholder="acc_" /></label><button type="submit" className="sv-btn sv-btn-quiet">Save</button>
              </form>
              <div className="sv-part">
                <h3>{seller.commissionBands.length ? "Own service fee" : "Service fee"}</h3>
                {bandsFor === seller._id ? <BandEditor bands={seller.commissionBands.length ? seller.commissionBands : data.commission} onSave={(bands) => saveBands(seller, bands)} onCancel={() => setBandsFor("")} /> : (
                  <>
                    {seller.commissionBands.length ? <BandList bands={seller.commissionBands} /> : <p>Standard</p>}
                    <div className="sv-row"><button type="button" className="sv-link" onClick={() => setBandsFor(seller._id)}>Change for this seller</button>{seller.commissionBands.length ? <button type="button" className="sv-link" onClick={() => saveBands(seller, [])}>Use standard</button> : null}</div>
                  </>
                )}
              </div>
              <div className="sv-row">
                {seller.status === "rejected" ? <p>Waiting for them to correct it: {seller.statusNote}</p> : seller.status !== "approved" ? <button type="button" className="sv-btn" disabled={seller.status === "pending" && (!seller.bank?.verified || seller.checks.length < checks.length)} onClick={() => setStatus(seller, "approved")}>{seller.status === "suspended" ? "Reopen shop" : "Approve"}</button> : <button type="button" className="sv-link" onClick={() => setStatus(seller, "suspended")}>Pause shop</button>}
                {seller.status === "pending" ? <button type="button" className="sv-link" onClick={() => setStatus(seller, "rejected")}>Ask for corrections</button> : null}
              </div>
            </article>
          ))}
        </>
      ) : null}

      {section === "messages" ? (
        <>
          <h1>Messages</h1>
          {!data.messages.length ? <div className="sv-empty"><p>Messages from the contact page arrive here.</p></div> : data.messages.map((item) => (
            <article className="sv-job" key={item._id}><header><h2>{item.subject}</h2><span>{day(item.createdAt)}</span></header><p className="sv-prewrap">{item.message}</p><p>{item.name}, <a href={`tel:${item.phone}`}>{item.phone}</a>, <a href={`mailto:${item.email}`}>{item.email}</a></p></article>
          ))}
        </>
      ) : null}

      {section === "leads" ? <Leads leads={data.leads} sarees={data.sarees} say={setMessage} onReload={load} onChange={(lead) => setData((old) => ({ ...old, leads: old.leads.map((one) => (one._id === lead._id ? lead : one)) }))} /> : null}
      {section === "planner" ? <Planner sarees={forSale} say={setMessage} onAdvertise={(post) => { setAdStart(post); window.location.hash = "ads"; }} /> : null}
      {section === "ads" ? <Ads sarees={forSale} start={adStart} onStarted={() => setAdStart(null)} say={setMessage} /> : null}

      {section === "diaries" ? (
        <>
          <h1>Client diaries</h1>
          <p>These photos appear on the home page. Ask each customer before you post their photo.</p>
          <form className="sv-inline" onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const entry = new FormData(form);
            setMessage("Uploading…");
            try {
              entry.set("image", await compressImage(entry.get("image"), { maxSizeMB: 5 }));
              await api("/api/testimonials", { method: "POST", form: entry });
              form.reset();
              setMessage("Photo added.");
              load();
            } catch (problem) {
              setMessage(problem.message);
            }
          }}>
            <label>Photo<input name="image" type="file" accept="image/*" required /></label><label>Caption<input name="caption" /></label><button className="sv-btn" type="submit">Add photo</button>
          </form>
          <div className="sv-grid">{data.diaries.map((item) => <figure className="sv-diary" key={item._id}><img src={imageSrc(item.imageUrl)} alt={item.caption || "Customer photo"} /><figcaption>{item.caption} <button type="button" className="sv-link" onClick={() => window.confirm("Remove this photo?") && act(`/api/testimonials/${item._id}`, undefined, "DELETE", "Photo removed.")}>Remove</button></figcaption></figure>)}</div>
        </>
      ) : null}
    </Dashboard>
  );
}
