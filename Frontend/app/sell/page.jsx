"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { BandList } from "../components/CommissionBands";
import ApplicationForm from "../components/ApplicationForm";
import { api, getSession, saveSession } from "../lib/session";

const steps = [
  ["Apply", "Fill in the form with your shop, sarees, PAN and bank details. We check everything, call you, and approve your shop."],
  ["Add your sarees", "Upload photos from your phone, set your price and your stock. We check each saree before it goes live."],
  ["Dispatch the order", "We collect the payment and send you the customer's address. You post the saree and add the tracking number."],
  ["Withdraw your money", "You see the amount as soon as the customer pays. After delivery and the customer's 1-day return period, press Withdraw and we send it to your bank account."]
];

export default function SellPage() {
  const [session, setSession] = useState(undefined);
  const [vendor, setVendor] = useState(null);
  const [terms, setTerms] = useState(null);
  useEffect(() => {
    const current = getSession();
    setSession(current);
    if (current?.user.role === "vendor") api("/api/vendors/me").then(setVendor).catch(() => {});
    api("/api/vendors/terms").then(setTerms).catch(() => {});
  }, []);

  async function apply(application) {
    await api("/api/vendors/apply", { method: "POST", body: application });
    saveSession({ ...session, user: { ...session.user, role: "vendor" } });
    window.location.href = "/vendor";
  }

  const role = session?.user.role;
  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-sellhero">
          <h1>Sell your sarees on Sahanvi</h1>
          <p>For handloom and premium fancy sarees only. We bring the customers, take the payment and pay you.</p>
          <a className="sv-btn sv-btn-light" href="#apply">Apply to sell</a>
        </div>
        <section className="sv-section">
          <ol className="sv-steps">{steps.map(([title, text]) => <li key={title}><h2>{title}</h2><p>{text}</p></li>)}</ol>
          {terms ? <div className="sv-sellrates"><h2>Our commission, by saree price</h2><BandList bands={terms.commissionBands} /></div> : null}
        </section>
        <section className="sv-section sv-apply" id="apply">
          <h2>Apply to sell</h2>
          {session === undefined ? null : !session ? (
            <><p>Create your seller login first. Then you fill in your shop, saree, PAN and bank details.</p><div className="sv-row"><Link className="sv-btn" href="/sell/register">Register as a seller</Link><Link className="sv-link" href="/login?returnTo=/sell">Sign in</Link></div></>
          ) : vendor?.status === "rejected" ? (
            <><p className="sv-note"><b>Please correct this and send again:</b> {vendor.statusNote}</p><ApplicationForm value={vendor} onSubmit={apply} /></>
          ) : role === "vendor" ? (
            <><p>You already have a seller account.</p><Link className="sv-btn" href="/vendor">Open seller dashboard</Link></>
          ) : role === "admin" ? (
            <p>You are signed in as an admin. Use a separate account to sell.</p>
          ) : (
            <><p>Keep these ready: your PAN card, a cancelled cheque or passbook, and a few photos of your sarees. We check every application and email you the result.</p><ApplicationForm value={{ contactName: session.user.name, phone: session.user.phone }} onSubmit={apply} /></>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
