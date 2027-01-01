"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { compressImage } from "../lib/imageCompression";
import { loadRazorpay } from "../lib/razorpay";
import { api, getSession } from "../lib/session";
import { imageSrc, money } from "../lib/shop";
import { Icon } from "./Header";

// Kept in memory only, so the same photo can be used on the next saree.
let lastPhoto = null;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Razorpay's window is part of the page, which an open dialog would cover, so
// the dialog is closed while paying.
function takePayment({ keyId, order, pass }, user) {
  return new Promise((resolve, reject) => {
    new window.Razorpay({
      key: keyId,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      name: "Sahanvi Handloom Sarees",
      description: "See it on you",
      timeout: 900,
      prefill: { name: user.name, email: user.email, contact: user.phone || "" },
      theme: { color: "#74351f" },
      handler: (payment) => api("/api/tryon/verify", { method: "POST", body: payment }).then(() => resolve(pass), reject),
      modal: { ondismiss: () => reject(new Error("Payment was not completed. Nothing has been made yet.")) }
    }).open();
  });
}

function TryOnWindow({ saree, price, pictures, onClose }) {
  const dialog = useRef(null);
  const paying = useRef(false);
  const open = useRef(true);
  const [session] = useState(getSession);
  const [pass, setPass] = useState(null);
  const [photo, setPhoto] = useState(() => lastPhoto && { file: lastPhoto, url: URL.createObjectURL(lastPhoto) });
  const [agreed, setAgreed] = useState(false);
  const [picture, setPicture] = useState("");
  const [busy, setBusy] = useState(session ? "Opening…" : "");
  const [status, setStatus] = useState("");
  const [refunded, setRefunded] = useState(false);

  useEffect(() => {
    open.current = true;
    if (!dialog.current.open) dialog.current.showModal();
    if (session) resume();
    return () => {
      open.current = false;
    };
  }, []);

  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo]);

  // Picks up a pack with pictures left, or a picture still being made.
  async function resume() {
    try {
      const passes = await api("/api/tryon/passes");
      const unfinished = passes.find(({ state }) => state === "working") || passes.find(({ recent, sareeCode }) => recent && sareeCode === saree.code);
      const unused = passes.find(({ state }) => state === "ready" || state === "refunding");
      if (!open.current) return;
      setPass(unused || null);
      if (unfinished) await watch(unfinished);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy("");
    }
  }

  async function watch(making) {
    setBusy("Draping the saree on your photo. This takes about a minute…");
    for (let tries = 0; tries < 100 && open.current; tries += 1) {
      const now = await api(`/api/tryon/${making._id}/result`).catch(() => null);
      if (now?.image) {
        setPicture(now.image);
        setPass(now.left ? now : null);
        return;
      }
      if (now && now.state !== "working") {
        setPass(now.state === "ready" ? now : null);
        setStatus(now.error ? `${now.error} It was not counted.` : "");
        return;
      }
      await pause(3000);
    }
    setStatus("This is taking longer than usual. Please open this window again in a few minutes.");
  }

  async function choose(file) {
    if (!file) return;
    setStatus("");
    const ready = await compressImage(file, { maxSizeMB: 4, maxDimension: 1600, always: true });
    if (!["image/jpeg", "image/png", "image/webp"].includes(ready.type)) return setStatus("This photo could not be opened. Please use a JPG or PNG photo.");
    lastPhoto = ready;
    setPhoto({ file: ready, url: URL.createObjectURL(ready) });
  }

  async function make(event) {
    event.preventDefault();
    setStatus("");
    setBusy("One moment…");
    try {
      let usable = pass;
      if (!usable) {
        await loadRazorpay();
        const begun = await api("/api/tryon/start", { method: "POST", body: { code: saree.code } });
        usable = begun.pass;
        if (begun.order) {
          paying.current = true;
          dialog.current.close();
          try {
            await takePayment(begun, session.user);
          } finally {
            paying.current = false;
            if (open.current) dialog.current.showModal();
          }
        }
        setPass({ ...usable, state: "ready" });
      }
      const form = new FormData();
      form.append("photo", photo.file, "photo.jpg");
      form.append("agreed", agreed);
      form.append("code", saree.code);
      await watch(await api(`/api/tryon/${usable._id}/photo`, { method: "POST", form }));
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy("");
    }
  }

  async function refund() {
    if (!window.confirm(`Return ${money(pass.price)} to the way you paid? You will need to pay again to try on sarees.`)) return;
    setBusy("Sending your refund…");
    try {
      await api(`/api/tryon/${pass._id}/refund`, { method: "POST" });
      setPass(null);
      setRefunded(true);
      setStatus("Your refund is on its way. Banks usually take 5 to 7 working days.");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy("");
    }
  }

  const back = encodeURIComponent(`/product/${encodeURIComponent(saree.code)}`);

  return (
    <dialog ref={dialog} className="sv-tryon" aria-labelledby="tryon-title" onClose={() => paying.current || onClose()}>
      <div className="sv-filter-head">
        <div><h2 id="tryon-title">See it on you</h2><p>{saree.name}</p></div>
        <button type="button" aria-label="Close" onClick={() => dialog.current.close()}><Icon name="close" /></button>
      </div>

      {picture ? (
        <div className="sv-tryon-result">
          <img src={picture} alt={`AI picture of you wearing ${saree.name}`} />
          <p>This picture is made by AI. The real colours, border and drape may look a little different.</p>
          <p><b>Save it now.</b> We delete this picture in about 15 minutes, and we never save your photo.</p>
          {pass ? <p>You can try <b>{pass.left} more saree{pass.left === 1 ? "" : "s"}</b>. Open any saree and choose “See it on you”.</p> : null}
          <div className="sv-row">
            <a className="sv-btn" href={picture} download={`sahanvi-${saree.code}.jpg`}>Save picture</a>
            {pass ? <Link className="sv-btn sv-btn-quiet" href="/new-arrivals">Try another saree</Link> : null}
            <button type="button" className="sv-link" onClick={() => { setPicture(""); setStatus(""); }}>Try another photo</button>
          </div>
        </div>
      ) : busy ? (
        <div className="sv-tryon-wait" role="status"><span /><p>{busy}</p></div>
      ) : !session ? (
        <div>
          <p>Upload your photo and see this saree on you. {money(price)} for {pictures} sarees of your choice.</p>
          <p>Please sign in first, so that your pack is saved to your account.</p>
          <div className="sv-row"><a className="sv-btn" href={`/login?returnTo=${back}`}>Sign in</a><a className="sv-link" href={`/signup?returnTo=${back}`}>Create an account</a></div>
        </div>
      ) : (
        <form onSubmit={make}>
          <div className="sv-tryon-pair">
            <label className="sv-tryon-pick">
              {photo ? <img src={photo.url} alt="Your photo" /> : <span><b>Add your photo</b>Stand facing the camera in good light, from head to knees</span>}
              <input type="file" accept="image/*" aria-label="Your photo" onChange={(event) => choose(event.target.files?.[0])} />
            </label>
            <img src={imageSrc(saree.imageUrl)} alt={saree.name} />
          </div>
          {photo ? <p>Tap your photo to change it.</p> : null}
          <label className="sv-tryon-agree"><input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} required /><span>This is my own photo and I am 18 or older. I agree to it being sent to Google, whose AI makes the picture. <a className="sv-link" href="/privacy-policy#try-on" target="_blank">How we treat your photo</a></span></label>
          <div className="sv-row">
            <button className="sv-btn" type="submit" disabled={!photo || !agreed || pass?.state === "refunding"}>{pass ? "See it on me" : `Pay ${money(price)} for ${pictures} sarees`}</button>
            {pass && !pass.used ? <button type="button" className="sv-link" onClick={refund}>Get my {money(pass.price)} back</button> : null}
          </div>
          {pass ? <p className="sv-tryon-note">{pass.state === "refunding" ? "Your refund has started." : `Already paid. ${pass.left} saree${pass.left === 1 ? "" : "s"} left to try.`}</p> : refunded ? null : <p className="sv-tryon-note">Try any {pictures} sarees, today or later. Pictures that fail are not counted, and you can get your money back until your first picture is made.</p>}
        </form>
      )}
      <p role="alert" className="sv-error">{status}</p>
    </dialog>
  );
}

// Hidden until the shop has switched try-on on.
export default function TryOn({ saree }) {
  const [offer, setOffer] = useState(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api("/api/tryon/config").then((config) => setOffer(config.enabled ? config : null)).catch(() => {});
  }, []);
  if (!offer) return null;
  return (
    <>
      <button type="button" className="sv-tryon-open" onClick={() => setOpen(true)}><Icon name="user" /><span><b>See it on you</b>Upload your photo: {offer.pictures} sarees for {money(offer.price)}</span></button>
      {open ? <TryOnWindow saree={saree} price={offer.price} pictures={offer.pictures} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
