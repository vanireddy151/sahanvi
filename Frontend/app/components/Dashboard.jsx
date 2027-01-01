"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { media } from "../data/media";
import { signOut } from "../lib/session";

export const day = (value) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

const tones = {
  good: ["approved", "delivered", "paid", "ready", "live"],
  wait: ["pending", "to_dispatch", "requested", "on_hold", "return_window", "needs_refund", "processing", "sending"],
  bad: ["rejected", "suspended", "returned", "cancelled", "sold out", "failed"]
};
const words = {
  requested: "Withdrawal requested", cancelled: "Returned",
  to_dispatch: "To dispatch", return_window: "In 1-day return period", awaiting_delivery: "Awaiting delivery", awaiting_dispatch: "Not dispatched yet", sending: "Being sent", failed: "Transfer failed", on_hold: "On hold, return open",
  ready: "Not withdrawn yet", pending: "Waiting for review", needs_refund: "Refund due", rejected: "Changes needed"
};

export function Pill({ value, label }) {
  const tone = Object.keys(tones).find((name) => tones[name].includes(value)) || "plain";
  return <span className={`sv-pill sv-pill-${tone}`}>{label || words[value] || value.charAt(0).toUpperCase() + value.slice(1)}</span>;
}

// The open section lives in the address (#orders) so refresh and back work.
export function useSection(sections) {
  const [section, setSection] = useState(sections[0]);
  useEffect(() => {
    const sync = () => {
      const wanted = window.location.hash.slice(1);
      setSection(sections.includes(wanted) ? wanted : sections[0]);
      window.scrollTo(0, 0);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [sections.join()]);
  return section;
}

export function Dashboard({ name, role, sections, active, message, children }) {
  return (
    <div className="sv-dash">
      <aside className="sv-dash-side">
        <Link href="/" className="sv-dash-logo"><img src={media.logo} alt="Sahanvi, go to the shop" /></Link>
        <p><b>{name}</b><br />{role}</p>
        <nav aria-label={role}>
          {sections.map(([key, label, count]) => <a key={key} href={`#${key}`} aria-current={active === key ? "page" : undefined}>{label}{count ? <b>{count}</b> : null}</a>)}
        </nav>
        <button type="button" className="sv-link" onClick={() => signOut()}>Sign out</button>
      </aside>
      <main className="sv-dash-main">
        {children}
      </main>
      <p role="status" className={`sv-toast${message ? " is-open" : ""}`}>{message}</p>
    </div>
  );
}

export function DispatchForm({ onSubmit }) {
  return (
    <form className="sv-inline" onSubmit={(event) => { event.preventDefault(); onSubmit(Object.fromEntries(new FormData(event.currentTarget))); }}>
      <label>Courier<input name="courierName" required placeholder="DTDC, India Post" /></label>
      <label>Tracking number<input name="trackingNumber" required /></label>
      <button className="sv-btn" type="submit">Mark as dispatched</button>
    </form>
  );
}
