"use client";

import { useState } from "react";
import { api } from "../lib/session";

const scenes = [["model", "Worn by a model"], ["folded", "Folded, with flowers"], ["drape", "Draped on a stand"]];
const MOST = 3;

// Makes extra shop photos from the real ones. Nothing is added to the saree
// until the person has compared it and kept it.
export default function StyledPhotos({ form, path, onChange }) {
  const [scene, setScene] = useState("model");
  const [made, setMade] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const kept = form.styledImages || [];

  async function make() {
    setBusy(true);
    setStatus("");
    try {
      const details = ["imageUrl", "palluImageUrl", "borderImageUrl", "bodyImageUrl", "type", "colour", "material", "fabric", "border", "design", "zariColour", "palluColour"];
      const { url, left } = await api(path, { method: "POST", body: { scene, ...Object.fromEntries(details.map((name) => [name, form[name]])) } });
      setMade(url);
      setStatus(`You can make ${left} more today.`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset className="sv-styled">
      <legend>Styled photos by AI (optional)</legend>
      <p>Add your real photos and fill in the colour, border and other details above. From them we make a new photo of the same saree, in about a minute.</p>
      {kept.length ? (
        <div className="sv-uploads">
          {kept.map((url) => <div key={url}><span className="sv-upload-box"><img src={url} alt="Styled photo you kept" /></span><button type="button" className="sv-link" onClick={() => onChange(kept.filter((other) => other !== url))}>Remove</button></div>)}
        </div>
      ) : null}
      {made ? (
        <div className="sv-styled-check">
          <figure><img src={form.imageUrl} alt="Your real photo" /><figcaption>Your real photo</figcaption></figure>
          <figure><img src={made} alt="New styled photo" /><figcaption>New styled photo</figcaption></figure>
          <div>
            <p><b>Compare them carefully.</b> Keep it only if the colour, border, zari and design are the same as your saree. AI can make mistakes, and customers can return a saree that looks different.</p>
            <div className="sv-row"><button type="button" className="sv-btn" onClick={() => { onChange([...kept, made]); setMade(""); setStatus("Kept. It is saved when you save the saree."); }}>It matches, keep it</button><button type="button" className="sv-link" onClick={() => setMade("")}>Do not use it</button></div>
          </div>
        </div>
      ) : kept.length < MOST ? (
        <div className="sv-row">
          <label>Style<select value={scene} disabled={busy} onChange={(event) => setScene(event.target.value)}>{scenes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <button type="button" className="sv-btn sv-btn-quiet" disabled={busy || !form.imageUrl} onClick={make}>{busy ? "Making your photo…" : "Make a styled photo"}</button>
        </div>
      ) : <p>You have added {MOST} styled photos, the most for one saree.</p>}
      <p role="status">{busy ? "This takes about a minute. Please keep this page open." : status}</p>
    </fieldset>
  );
}
