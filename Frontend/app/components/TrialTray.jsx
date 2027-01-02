"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../lib/session";
import { imageSrc } from "../lib/shop";
import { saveChosen, useChosen, useOffer } from "../lib/trialRoom";
import { Icon } from "./Header";

// Not where it would cover something the customer is busy with.
const AWAY = /^\/(try-on|cart|login|signup|admin|vendor|sell|profile)(\/|$)/;

// The sarees added with the camera button, at the bottom while browsing.
export default function TrialTray() {
  const path = usePathname();
  const offer = useOffer();
  const chosen = useChosen();
  const [sarees, setSarees] = useState(null);
  const [full, setFull] = useState(false);
  const wanted = Boolean(offer?.enabled && chosen.length && !AWAY.test(path));

  useEffect(() => {
    if (wanted && !sarees) api("/api/sarees").then(setSarees).catch(() => {});
  }, [wanted, sarees]);

  useEffect(() => {
    const tell = () => setFull(true);
    window.addEventListener("sahanvi-trial-full", tell);
    return () => window.removeEventListener("sahanvi-trial-full", tell);
  }, []);
  useEffect(() => setFull(false), [chosen.length]);

  // Sarees sold since they were chosen give their place back.
  const shown = sarees ? chosen.map((code) => sarees.find((saree) => saree.code === code)).filter(Boolean) : [];
  useEffect(() => {
    if (sarees && shown.length < chosen.length) saveChosen(shown.map((saree) => saree.code));
  }, [sarees, chosen]);
  const count = sarees ? shown.length : chosen.length;
  const open = wanted && count > 0;
  useEffect(() => {
    document.body.classList.toggle("sv-has-tray", open);
    return () => document.body.classList.remove("sv-has-tray");
  }, [open]);
  if (!open) return null;

  return (
    <aside className="sv-tray" aria-label="Your Trial Room">
      <ul>
        {shown.map((saree) => (
          <li key={saree.code}><img src={imageSrc(saree.imageUrl)} alt={saree.name} /><button type="button" aria-label={`Take ${saree.name} out of the Trial Room`} onClick={() => saveChosen(chosen.filter((code) => code !== saree.code))}><Icon name="close" /></button></li>
        ))}
      </ul>
      <p role="status"><b>{count} of {offer.pictures} in your Trial Room</b><span className={full ? "is-full" : undefined}>{full ? "That is the most. Take one out to add another." : count < offer.pictures ? "Tap the camera on more sarees you like." : "Ready for your photo."}</span></p>
      <Link className="sv-btn" href="/try-on?step=photo">Take your photo</Link>
    </aside>
  );
}
