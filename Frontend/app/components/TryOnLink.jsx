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
      <div className="sv-trial-pitch">
        <span>New</span>
        <h2>Digital Trial Room</h2>
        <p>{offer?.enabled ? <>See yourself in <b>{offer.pictures} sarees for {money(offer.price)}</b></> : "See yourself in our sarees. Opening soon."}</p>
      </div>
      <ol>
        <li><Icon name="heart" />Choose your sarees</li>
        <li><Icon name="camera" />Take your photo</li>
        <li><Icon name="user" />See them on you</li>
      </ol>
      <Link className="sv-btn" href="/try-on">{offer?.enabled ? "Try it now" : "Visit the Trial Room"}</Link>
    </section>
  );
}

export function MyLooksLink() {
  return useOffer()?.enabled ? <p><Link className="sv-link" href="/try-on#my-looks">My Trial Room pictures</Link></p> : null;
}
