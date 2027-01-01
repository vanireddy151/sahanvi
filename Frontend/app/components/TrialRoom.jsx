"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { compressImage } from "../lib/imageCompression";
import { loadRazorpay } from "../lib/razorpay";
import { api, getSession, signOut } from "../lib/session";
import { imageSrc, money } from "../lib/shop";
import { getChosen, getPhoto, saveChosen, savePhoto, useOffer } from "../lib/trialRoom";
import Camera from "./Camera";
import { Icon } from "./Header";

const CHECK_EVERY = 3000;
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const day = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
const readAsUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

function takePayment({ keyId, order }, user) {
  return new Promise((resolve, reject) => {
    new window.Razorpay({
      key: keyId,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      name: "Sahanvi Handloom Sarees",
      description: "Digital Trial Room",
      timeout: 900,
      prefill: { name: user.name, email: user.email, contact: user.phone || "" },
      theme: { color: "#74351f" },
      handler: (payment) => api("/api/tryon/verify", { method: "POST", body: payment }).then(resolve, reject),
      modal: { ondismiss: () => reject(new Error("Payment was not completed. Your sarees and photo are still here.")) }
    }).open();
  });
}

function LookCard({ look, onDelete }) {
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (look.state === "ready") api(`/api/tryon/looks/${look._id}`).then((data) => setImage(data.image)).catch((problem) => setError(problem.message));
  }, [look._id, look.state]);

  return (
    <article className="sv-look">
      <div className="sv-look-photo">
        {image ? <img src={image} alt={`AI picture of you wearing ${look.sareeName}`} /> : look.state === "failed" || error ? <p>{error || look.error} This one was not counted.</p> : <p role="status"><span className="sv-spin" />{look.state === "ready" ? "Opening…" : "Draping the saree. This takes about a minute…"}</p>}
      </div>
      <h3>{look.sareeName}</h3>
      {look.state === "ready" ? <p>Kept until {day(look.expiresAt)}</p> : null}
      <div className="sv-row">
        {image ? <a className="sv-link" href={image} download={`sahanvi-${look.sareeCode}.jpg`}>Save picture</a> : null}
        <Link className="sv-link" href={`/product/${encodeURIComponent(look.sareeCode)}`}>Buy this saree</Link>
        {look.state === "making" ? null : <button type="button" className="sv-link" aria-label={`Delete the picture of ${look.sareeName}`} onClick={() => onDelete(look)}>Delete</button>}
      </div>
    </article>
  );
}

export default function TrialRoom({ sarees: initial }) {
  const offer = useOffer();
  const looksTitle = useRef(null);
  const [session, setSession] = useState(null);
  const [sarees, setSarees] = useState(initial);
  const [type, setType] = useState("");
  const [chosen, setChosen] = useState([]);
  const [photo, setPhoto] = useState("");
  const [camera, setCamera] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [library, setLibrary] = useState({ pack: null, looks: [] });
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const { pack, looks } = library;
  const most = pack?.left || offer?.pictures || 0;
  const making = looks.some((look) => look.state === "making");

  const load = () => api("/api/tryon/library").then(setLibrary);

  useEffect(() => {
    setSession(getSession());
    setPhoto(getPhoto());
    if (!initial) api("/api/sarees").then(setSarees).catch((error) => setStatus(error.message));
  }, [initial]);

  useEffect(() => {
    if (sarees) setChosen(getChosen().filter((code) => sarees.some((saree) => saree.code === code)));
  }, [sarees]);

  useEffect(() => {
    if (session && offer?.enabled) load().catch((error) => (error.status === 401 ? signOut("/login?returnTo=/try-on") : setStatus(error.message)));
  }, [session, offer]);

  useEffect(() => {
    if (!making) return undefined;
    const timer = setInterval(() => load().catch(() => {}), CHECK_EVERY);
    return () => clearInterval(timer);
  }, [making]);

  if (!offer) return <div className="sv-empty" aria-busy="true"><p>Opening the Trial Room…</p></div>;
  if (!offer.enabled) return <div className="sv-empty"><h2>Opening soon</h2><p>You will be able to see our sarees on you here.</p><Link className="sv-btn" href="/new-arrivals">See new arrivals</Link></div>;

  // Only as many as can still be made, in case a pack has fewer left.
  const picked = chosen.slice(0, most);
  const types = [...new Set((sarees || []).map((saree) => saree.type))].sort();

  function toggle(code) {
    const next = picked.includes(code) ? picked.filter((other) => other !== code) : [...picked, code];
    setChosen(next);
    saveChosen(next);
  }

  function keepPhoto(next) {
    setPhoto(next);
    savePhoto(next);
  }

  async function choosePhoto(file) {
    if (!file) return;
    setStatus("");
    const ready = await compressImage(file, { maxSizeMB: 2, maxDimension: 1200, always: true });
    if (ready.type !== "image/jpeg") return setStatus("This photo could not be opened. Please use a JPG or PNG photo.");
    keepPhoto(await readAsUrl(ready));
  }

  async function make(event) {
    event.preventDefault();
    setStatus("");
    setBusy("One moment…");
    try {
      if (!pack) {
        await loadRazorpay();
        const begun = await api("/api/tryon/start", { method: "POST" });
        if (begun.order) await takePayment(begun, session.user);
        await load();
      }
      const form = new FormData();
      form.append("photo", await (await fetch(photo)).blob(), "me.jpg");
      form.append("agreed", agreed);
      form.append("codes", picked.join(","));
      await api("/api/tryon/make", { method: "POST", form });
      setChosen([]);
      saveChosen([]);
      await load();
      looksTitle.current?.scrollIntoView({ behavior: "smooth" });
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy("");
    }
  }

  async function refund() {
    if (!window.confirm(`Return ${money(pack.price)} to the way you paid? You will need to pay again to use the Trial Room.`)) return;
    setBusy("Sending your refund…");
    try {
      await api(`/api/tryon/${pack._id}/refund`, { method: "POST" });
      setStatus("Your refund is on its way. Banks usually take 5 to 7 working days.");
      await load();
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy("");
    }
  }

  async function remove(look) {
    if (look.state === "ready" && !window.confirm("Delete this picture now? It cannot be brought back.")) return;
    try {
      await api(`/api/tryon/looks/${look._id}`, { method: "DELETE" });
      await load();
    } catch (error) {
      setStatus(error.message);
    }
  }

  return (
    <div className="sv-trial">
      <form onSubmit={make}>
        <section>
          <div className="sv-heading">
            <h2>1. Choose your sarees</h2>
            <p role="status">{picked.length} of {most} chosen</p>
            {types.length > 1 ? <label>Show <select value={type} onChange={(event) => setType(event.target.value)}><option value="">All sarees</option>{types.map((name) => <option key={name}>{name}</option>)}</select></label> : null}
          </div>
          <div className="sv-pick">
            {(sarees || []).filter((saree) => !type || saree.type === type).map((saree) => {
              const on = picked.includes(saree.code);
              return (
                <button type="button" key={saree.code} aria-pressed={on} disabled={!on && picked.length >= most} onClick={() => toggle(saree.code)}>
                  <img src={imageSrc(saree.imageUrl)} alt="" loading="lazy" />
                  {on ? <span><Icon name="check" /></span> : null}
                  <b>{saree.name}</b>{money(saree.price)}
                </button>
              );
            })}
          </div>
        </section>

        <section className="sv-trial-photo">
          <div>
            <h2>2. Take your photo</h2>
            <p>Stand facing the camera in good light, and see yourself beautifully draped in a Sahanvi saree.</p>
            <div className="sv-row">
              <button type="button" className="sv-btn" onClick={() => (navigator.mediaDevices?.getUserMedia ? setCamera(true) : setStatus("This browser cannot open your camera. Please choose a photo instead."))}>{photo ? "Take it again" : "Open camera"}</button>
              <label className="sv-btn sv-btn-quiet sv-trial-file">Choose a photo<input type="file" accept="image/*" onChange={(event) => { choosePhoto(event.target.files?.[0]); event.target.value = ""; }} /></label>
              {photo ? <button type="button" className="sv-link" onClick={() => keepPhoto("")}>Remove</button> : null}
            </div>
          </div>
          {photo ? <img src={photo} alt="Your photo" /> : <div className="sv-trial-blank"><Icon name="user" /></div>}
        </section>

        <section>
          <h2>3. See them on you</h2>
          {!session ? (
            <>
              <p>Sign in so that only you can see your pictures. Your sarees and photo will still be here.</p>
              <div className="sv-row"><a className="sv-btn" href="/login?returnTo=/try-on">Sign in</a><a className="sv-link" href="/signup?returnTo=/try-on">Create an account</a></div>
            </>
          ) : (
            <>
              <label className="sv-tryon-agree"><input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} required /><span>This is my own photo and I am 18 or older. I agree to it being sent to Google, whose AI makes the pictures. <a className="sv-link" href="/privacy-policy#try-on" target="_blank">How we treat your photo</a></span></label>
              <div className="sv-row">
                <button className="sv-btn" type="submit" disabled={Boolean(busy) || !photo || !agreed || !picked.length || pack?.state === "refunding"}>{busy || (pack ? (picked.length ? `See ${plural(picked.length, "saree")} on me` : "Choose a saree above") : `Pay ${money(offer.price)} for ${offer.pictures} sarees`)}</button>
                {pack && !pack.used && !busy ? <button type="button" className="sv-link" onClick={refund}>Get my {money(pack.price)} back</button> : null}
              </div>
              <p className="sv-tryon-note">{pack?.state === "refunding" ? "Your refund has started." : pack ? `Already paid. ${plural(pack.left, "saree")} left to try.` : `One payment lets you try any ${offer.pictures} sarees, together or one by one. Pictures that fail are not counted, and you can get your money back until your first picture is made.`}</p>
            </>
          )}
          <p role="alert" className="sv-error">{status}</p>
        </section>
      </form>

      {session ? (
        <section id="my-looks" className="sv-looks">
          <h2 ref={looksTitle}>My pictures</h2>
          <p>Only you can see these. Each one is deleted after {offer.keepDays} days, so save the ones you like. They are made by AI, so the real colours, border and drape may look a little different.</p>
          {looks.length ? <div className="sv-look-grid">{looks.map((look) => <LookCard key={look._id} look={look} onDelete={remove} />)}</div> : <p>Your pictures will appear here.</p>}
        </section>
      ) : null}
      {camera ? <Camera onPhoto={choosePhoto} onClose={() => setCamera(false)} onError={setStatus} /> : null}
    </div>
  );
}
