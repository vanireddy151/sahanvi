"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { trialSteps } from "../data/trialSteps";
import { money } from "../lib/shop";
import { addChosen, getChosen, saveChosen, useChosen, useOffer } from "../lib/trialRoom";
import { Icon } from "./Header";
import PickerPopup from "./PickerPopup";
import ThreadWord from "./ThreadWord";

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

// On a saree card: tap to put the saree in the Trial Room, tap again to take it out.
export function TryOnCardButton({ saree }) {
  const offer = useOffer();
  const chosen = useChosen();
  if (!offer?.enabled) return null;
  const on = chosen.includes(saree.code);
  function toggle() {
    const codes = getChosen();
    if (on) saveChosen(codes.filter((code) => code !== saree.code));
    else if (codes.length < offer.pictures) saveChosen([...codes, saree.code]);
    else window.dispatchEvent(new Event("sahanvi-trial-full"));
  }
  return <button type="button" className={`sv-save sv-card-try${on ? " is-in" : ""}`} aria-pressed={on} title={on ? "In your Trial Room" : "Try it on you"} aria-label={`${saree.name}: ${on ? "in your Trial Room" : "add to the Trial Room"}`} onClick={toggle}><Icon name="camera" /></button>;
}

export function TryOnBand() {
  const offer = useOffer();
  const [choosing, setChoosing] = useState(false);
  return (
    <section className="sv-trial-band">
      <div className="sv-trial-pitch">
        <ThreadWord />
        <h2>Digital Trial Room</h2>
        <p>{offer?.enabled ? `See yourself in any ${offer.pictures} sarees you like.` : "See yourself in our sarees. Opening soon."}</p>
      </div>
      <ol>
        <li><span className="sv-step"><img src={trialSteps.choose} alt="A midnight blue saree with a gold border" /><i><Icon name="check" /></i></span><b>Choose your sarees</b></li>
        <li><span className="sv-step is-camera"><img src={trialSteps.photo} alt="A woman standing and facing the camera" /><i><Icon name="camera" /></i></span><b>Take your photo</b></li>
        <li><span className="sv-step">{trialSteps.result ? <img src={trialSteps.result} alt="The same woman, now wearing the midnight blue saree, in a picture made by AI" /> : <span><Icon name="user" />Your picture</span>}</span><b>See the result</b></li>
      </ol>
      {offer?.enabled ? <button type="button" className="sv-btn" aria-haspopup="dialog" onClick={() => setChoosing(true)}>Try it now</button> : <Link className="sv-btn" href="/try-on">Visit the Trial Room</Link>}
      {choosing ? <PickerPopup most={offer.pictures} onClose={() => setChoosing(false)} /> : null}
    </section>
  );
}

export function MyLooksLink() {
  return useOffer()?.enabled ? <p><Link className="sv-link" href="/try-on#my-looks">My Trial Room pictures</Link></p> : null;
}
