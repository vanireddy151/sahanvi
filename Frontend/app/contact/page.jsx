"use client";

import { useEffect, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import OrbitCard from "../components/OrbitCard";
import { getCameFrom } from "../lib/cameFrom";
import { api } from "../lib/session";

export default function ContactPage() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [subject, setSubject] = useState("");

  // Links such as "Ask about this saree" say which saree the question is about.
  useEffect(() => {
    const about = new URLSearchParams(window.location.search).get("about");
    if (about) setSubject(`About the saree: ${about.slice(0, 120)}`);
  }, []);

  async function submitInquiry(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setStatus("");
    try {
      await api("/api/inquiries", { method: "POST", body: { ...Object.fromEntries(new FormData(form)), cameFrom: getCameFrom() } });
      form.reset();
      setSubject("");
      setStatus("Thank you. Your message has reached us and we will reply soon.");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title"><h1>Contact us</h1><p>Ask about a saree, an order, stitching or shipping.</p></div>
        <div className="sv-cart">
          <form className="sv-form" onSubmit={submitInquiry}>
            <label>Name<input name="name" autoComplete="name" required /></label>
            <label>Email<input name="email" type="email" autoComplete="email" required /></label>
            <label>Phone<input name="phone" type="tel" autoComplete="tel" required /></label>
            <label>Subject<input name="subject" value={subject} onChange={(event) => setSubject(event.target.value)} required /></label>
            <label>Message<textarea name="message" rows="6" required /></label>
            <button className="sv-btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
            <p role="status" className="sv-status">{status}</p>
          </form>
          <div className="sv-contact-side">
          <aside className="sv-summary">
            <h2>Call or write</h2>
            <p><a href="tel:+919160559999">+91 91605 59999</a></p>
            <p><a href="mailto:orders@sahanvi.com">orders@sahanvi.com</a></p>
            <p>Flat-406 Vaishnovi TNR, Vasavi Colony, Saroor Nagar, Hyderabad, Telangana</p>
          </aside>
          <div className="sv-contact-card">
            <OrbitCard />
            <small>Drag the card to turn it</small>
            <a href="https://www.instagram.com/sahanvibyswapnavani/" target="_blank" rel="noopener noreferrer">Follow us on Instagram <b>@sahanvibyswapnavani</b></a>
          </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
