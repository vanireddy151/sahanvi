"use client";

import { useState } from "react";
import { sareeKinds } from "../data/application";
import { menus } from "../data/navigation";
import { colours, occasions, stockDetailFields } from "../data/sareeOptions";
import { compressImage } from "../lib/imageCompression";
import { api } from "../lib/session";
import { imageSrc } from "../lib/shop";
import StyledPhotos from "./StyledPhotos";

const categories = { ...menus, "Sahanvi Vintage": ["Sahanvi Vintage"] };
const photos = [["imageUrl", "Full saree", "full"], ["palluImageUrl", "Pallu", "pallu"], ["borderImageUrl", "Border", "border"], ["bodyImageUrl", "Body", "body"]];
const withCurrent = (options, value) => (value && !options.includes(value) ? [value, ...options] : options);

const blank = { category: "Heritage Sarees", type: menus["Heritage Sarees"][0], kind: "", name: "", code: "", price: "", stock: 1, colour: "", occasion: "", fabric: "", description: "", length: "6.3 meters with blouse", blouseStatus: "Unstitched", fallPico: false, customBlouseStitching: false, isNewArrival: true };

// Shared by sellers and the admin. `isAdmin` adds the code and shop controls.
export default function SareeForm({ saree, isAdmin = false, uploadPath, onSave, onCancel }) {
  const [form, setForm] = useState({ ...blank, ...saree });
  const [uploading, setUploading] = useState({});
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const busy = Object.values(uploading).some(Boolean);

  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const field = (name) => ({ name, value: form[name] ?? "", onChange: (event) => set(name, event.target.value) });
  const check = (name) => ({ type: "checkbox", checked: Boolean(form[name]), onChange: (event) => set(name, event.target.checked) });

  async function upload(name, file) {
    if (!file) return;
    setUploading((current) => ({ ...current, [name]: true }));
    setErrors((current) => ({ ...current, [name]: "" }));
    try {
      const data = new FormData();
      data.append("image", await compressImage(file, { maxSizeMB: 5 }));
      const { url } = await api(uploadPath, { method: "POST", form: data });
      set(name, url);
    } catch (error) {
      setErrors((current) => ({ ...current, [name]: error.message }));
    } finally {
      setUploading((current) => ({ ...current, [name]: false }));
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.imageUrl) return setStatus("Please add the full saree photo.");
    setSaving(true);
    setStatus("");
    try {
      await onSave(form);
    } catch (error) {
      setStatus(error.message);
      setSaving(false);
    }
  }

  const toggle = (name, option) => {
    const now = form[name] || [];
    set(name, now.includes(option) ? now.filter((value) => value !== option) : [...now, option]);
  };

  return (
    <form className="sv-form sv-sareeform" onSubmit={submit}>
      <fieldset>
        <legend>Photos</legend>
        <p>Take real photos of the saree you are selling, like the examples. Fold it neatly with the border showing, on a plain background in daylight. You can place a few flowers or bangles beside it. Hold the phone upright and fill the picture with the saree.</p>
        <p>Customers see these photos on the home page, in the collections and on the saree&apos;s own page.</p>
        <div className="sv-uploads">
          {photos.map(([name, label, example]) => (
            <label key={name} className="sv-upload">
              <span className="sv-upload-box">{uploading[name] ? "Uploading…" : form[name] ? <img src={imageSrc(form[name])} alt={`${label} photo`} /> : <><img className="is-example" src={`/assets/photo-guide/${example}.jpg`} alt="" /><em>Add photo</em></>}</span>
              {label}{name === "imageUrl" ? " (required)" : ""}
              <input type="file" accept="image/*" disabled={uploading[name]} onChange={(event) => upload(name, event.target.files?.[0])} />
              {errors[name] ? <span className="sv-error" role="alert">{errors[name]}</span> : null}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>About the saree</legend>
        <label>Name<input {...field("name")} placeholder="Midnight blue Gadwal silk with zari border" maxLength={140} required /></label>
        <div className="sv-form-pair">
          <label>Handloom or premium fancy?<select {...field("kind")} required><option value="" disabled>Choose</option>{sareeKinds.map((name) => <option key={name}>{name}</option>)}</select></label>
          <label>Group<select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value, type: categories[event.target.value][0] }))}>{Object.keys(categories).map((name) => <option key={name}>{name}</option>)}</select></label>
          <label>Saree type<select {...field("type")}>{withCurrent(categories[form.category] || [], form.type).map((name) => <option key={name}>{name}</option>)}</select></label>
          <label>Price in rupees, before GST<input {...field("price")} inputMode="numeric" required /></label>
          <label>How many do you have?<input {...field("stock")} type="number" min="0" step="1" required /></label>
          <label>Main colour<select {...field("colour")}><option value="">Choose</option>{withCurrent(colours, form.colour).map((name) => <option key={name}>{name}</option>)}</select></label>
          <label>Occasion<select {...field("occasion")}><option value="">Choose</option>{withCurrent(occasions, form.occasion).map((name) => <option key={name}>{name}</option>)}</select></label>
          <label>Fabric<input {...field("fabric")} placeholder="Pure silk" /></label>
          <label>Blouse<select {...field("blouseStatus")}>{["Unstitched", "Stitched", "No Blouse"].map((name) => <option key={name}>{name}</option>)}</select></label>
          <label>Length<select {...field("length")}>{withCurrent(["6.3 meters with blouse", "5.5 meters"], form.length).map((name) => <option key={name}>{name}</option>)}</select></label>
          {isAdmin ? <label>Saree code<input {...field("code")} required /></label> : null}
        </div>
        <label>Description<textarea {...field("description")} rows="4" placeholder="Who wove it, how the border is made, anything a buyer should know" /></label>
      </fieldset>

      <fieldset>
        <legend>Help buyers find it</legend>
        {stockDetailFields.map(([name, label, options]) => (
          <details key={name}>
            <summary>{label}{form[name]?.length ? `: ${form[name].join(", ")}` : ""}</summary>
            <div className="sv-checks">{options.map((option) => <label key={option}><input type="checkbox" checked={(form[name] || []).includes(option)} onChange={() => toggle(name, option)} />{option}</label>)}</div>
          </details>
        ))}
        <div className="sv-checks">
          <label><input {...check("fallPico")} />Fall and pico available</label>
          <label><input {...check("customBlouseStitching")} />Blouse stitching available</label>
          {isAdmin ? <label><input {...check("isNewArrival")} />Show in new arrivals</label> : null}
        </div>
      </fieldset>

      <StyledPhotos form={form} path={uploadPath.replace("upload-image", "styled-photo")} onChange={(images) => set("styledImages", images)} />

      <div className="sv-row">
        <button className="sv-btn" type="submit" disabled={busy || saving}>{busy ? "Photos uploading…" : saving ? "Saving…" : isAdmin ? "Save saree" : "Send for review"}</button>
        <button type="button" className="sv-link" onClick={onCancel}>Cancel</button>
      </div>
      <p role="alert" className="sv-error">{status}</p>
    </form>
  );
}
