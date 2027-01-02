"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { trialSteps } from "../data/trialSteps";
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
        <p>{offer?.enabled ? `See yourself in any ${offer.pictures} sarees you like.` : "See yourself in our sarees. Opening soon."}</p>
      </div>
      <ol>
        <li><span className="sv-step"><img src={trialSteps.choose} alt="A midnight blue saree with a gold border" /><i><Icon name="check" /></i></span><b>1. Choose your sarees</b></li>
        <li><span className="sv-step is-camera"><img src={trialSteps.photo} alt="A woman standing and facing the camera" /><i><Icon name="camera" /></i></span><b>2. Take your photo</b></li>
        <li><span className="sv-step">{trialSteps.result ? <><img src={trialSteps.result} alt="The same woman, now wearing the midnight blue saree, in a picture made by AI" /><small>AI picture</small></> : <span><Icon name="user" />Your picture</span>}</span><b>3. See the result</b></li>
      </ol>
      <Link className="sv-btn" href="/try-on">{offer?.enabled ? "Try it now" : "Visit the Trial Room"}</Link>
    </section>
  );
}

export function MyLooksLink() {
  return useOffer()?.enabled ? <p><Link className="sv-link" href="/try-on#my-looks">My Trial Room pictures</Link></p> : null;
}
