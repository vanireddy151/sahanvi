"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { money } from "../lib/shop";
import { addChosen, useOffer } from "../lib/trialRoom";
import { Icon } from "./Header";

// The button and the pictures link are hidden until the Trial Room is open.
export function TryOnButton({ code }) {
  const offer = useOffer();
  const router = useRouter();
  if (!offer?.enabled) return null;
  return (
    <button type="button" className="sv-tryon-open" onClick={() => { addChosen(code); router.push("/try-on"); }}>
      <Icon name="camera" /><span><b>See it on you</b>Take your photo: {offer.pictures} sarees for {money(offer.price)}</span>
    </button>
  );
}

export function TryOnBand() {
  const offer = useOffer();
  return (
    <section className="sv-trial-band">
      <div><h2>Digital Trial Room</h2><p>{offer?.enabled ? `Choose ${offer.pictures} sarees, take your photo and see them on you for ${money(offer.price)}.` : "Choose sarees, take your photo and see them on you. Opening soon."}</p></div>
      <Link className="sv-btn sv-btn-light" href="/try-on">Visit the Trial Room</Link>
    </section>
  );
}

export function MyLooksLink() {
  return useOffer()?.enabled ? <p><Link className="sv-link" href="/try-on#my-looks">My Trial Room pictures</Link></p> : null;
}
