"use client";

import { useState } from "react";
import { businessTypes, monthlyStock, sareeKinds, sources } from "../data/application";
import { allMenuItems } from "../data/navigation";
import { compressImage } from "../lib/imageCompression";
import { api } from "../lib/session";
import SellerFields, { readSeller } from "./SellerFields";

const slots = [["sample1", "Saree photo 1 (required)"], ["sample2", "Saree photo 2"], ["sample3", "Saree photo 3"], ["sample4", "Saree photo 4"]];

function Choice({ name, label, options, value = "" }) {
  return <label>{label}<select name={name} defaultValue={value} required><option value="" disabled>Choose</option>{options.map((option) => <option key={option}>{option}</option>)}</select></label>;
}

export default function ApplicationForm({ value = {}, onSubmit }) {
  const old = value.application || {};
  const [files, setFiles] = useState(Object.fromEntries((old.samplePhotos || []).map((url, index) => [`sample${index + 1}`, { url, preview: url }])));
  const [types, setTypes] = useState(old.sareeTypes || []);
  const [kinds, setKinds] = useState(old.kinds || []);
  const [problems, setProblems] = useState({});
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const uploading = Object.values(files).some((file) => file.uploading);

  async function upload(name, kind, file) {
    if (!file) return;
    setProblems((now) => ({ ...now, [name]: "" }));
    setFiles((now) => ({ ...now, [name]: { uploading: true } }));
    try {
      const form = new FormData();
      form.append("image", await compressImage(file, { maxSizeMB: 5 }));
      const saved = await api(`/api/vendors/application-photo?kind=${kind}`, { method: "POST", form });
      setFiles((now) => ({ ...now, [name]: { ...saved, preview: URL.createObjectURL(file) } }));
    } catch (error) {
      setFiles(({ [name]: _removed, ...rest }) => rest);
      setProblems((now) => ({ ...now, [name]: error.message }));
    }
  }

  const photo = (name, label, kind) => (
    <label className="sv-upload" key={name}>
      <span className="sv-upload-box">{files[name]?.uploading ? "Uploading…" : files[name]?.preview ? <img src={files[name].preview} alt={`${label} preview`} /> : "Add photo"}</span>
      {label}
      <input type="file" accept="image/*" onChange={(event) => upload(name, kind, event.target.files?.[0])} />
      {problems[name] ? <span className="sv-error" role="alert">{problems[name]}</span> : null}
    </label>
  );

  async function submit(event) {
    event.preventDefault();
    const { accountHolder, accountNumber, confirmAccountNumber, ifsc, agreed, ...fields } = readSeller(event.currentTarget);
    const samplePhotos = slots.map(([name]) => files[name]?.url).filter(Boolean);
    if (!kinds.length) return setStatus("We sell only handloom and premium fancy sarees. Please choose what you have.");
    if (!types.length) return setStatus("Please choose the sarees you sell.");
    if (!samplePhotos.length) return setStatus("Please add at least one photo of your sarees.");
    if (!files.panCard?.id) return setStatus("Please add a photo of the PAN card.");
    if (!files.bankProof?.id) return setStatus("Please add a photo of a cancelled cheque or passbook.");
    if (accountNumber !== confirmAccountNumber) return setStatus("The two account numbers do not match.");
    setBusy(true);
    setStatus("");
    try {
      const document = ({ id, format }) => ({ id, format });
      await onSubmit({ ...fields, kinds, sareeTypes: types, samplePhotos, panCard: document(files.panCard), bankProof: document(files.bankProof), bank: { accountHolder, accountNumber, confirmAccountNumber, ifsc }, agreed: agreed === "on" });
    } catch (error) {
      setStatus(error.message);
      setBusy(false);
    }
  }

  return (
    <form className="sv-form sv-sareeform" onSubmit={submit}>
      <fieldset>
        <legend>1. You and your shop</legend>
        <SellerFields value={value} />
      </fieldset>

      <fieldset>
        <legend>2. Your work</legend>
        <div className="sv-form-pair">
          <Choice name="businessType" label="Type of business" options={businessTypes} value={old.businessType} />
          <Choice name="source" label="Where do your sarees come from?" options={sources} value={old.source} />
          <label>Years of experience<input name="years" type="number" min="0" max="100" defaultValue={old.years} required /></label>
          <Choice name="monthlyStock" label="Sarees you can supply each month" options={monthlyStock} value={old.monthlyStock} />
          <label>Weaver ID (Pehchan) card number, if any<input name="weaverCard" defaultValue={old.weaverCard} maxLength={60} /></label>
          <label>Silk Mark or Handloom Mark number, if any<input name="markNumber" defaultValue={old.markNumber} maxLength={60} /></label>
        </div>
        <div role="group" aria-label="Handloom or premium fancy">
          <b>What do you have?</b>
          <p>We sell only handloom and premium fancy sarees.</p>
          <div className="sv-checks">{sareeKinds.map((kind) => <label key={kind}><input type="checkbox" checked={kinds.includes(kind)} onChange={() => setKinds(kinds.includes(kind) ? kinds.filter((item) => item !== kind) : [...kinds, kind])} />{kind}</label>)}</div>
        </div>
        <div role="group" aria-label="Sarees you sell">
          <b>Which types of saree?</b>
          <div className="sv-checks">{allMenuItems.map((type) => <label key={type}><input type="checkbox" checked={types.includes(type)} onChange={() => setTypes(types.includes(type) ? types.filter((item) => item !== type) : [...types, type])} />{type}</label>)}</div>
        </div>
        <div className="sv-form-pair">
          <label>Your lowest saree price, ₹<input name="lowestPrice" type="number" min="1" step="1" defaultValue={old.lowestPrice} required /></label>
          <label>Your highest saree price, ₹<input name="highestPrice" type="number" min="1" step="1" defaultValue={old.highestPrice} required /></label>
        </div>
        <label>About your work<textarea name="about" rows="3" maxLength={800} defaultValue={value.about} placeholder="Who weaves, how many looms, what you are known for" /></label>
        <label>Instagram, Facebook or website link, if any<input name="link" type="url" placeholder="https://" defaultValue={old.link} /></label>
        <b>Photos of sarees you have made or sold</b>
        <div className="sv-uploads">{slots.map(([name, label]) => photo(name, label, "sample"))}</div>
      </fieldset>

      <fieldset>
        <legend>3. Identity</legend>
        <p>Only the Sahanvi team can see these. Please do not send your Aadhaar card; we do not need it. <a className="sv-link" href="/privacy-policy#sellers" target="_blank">How we protect your details</a></p>
        <div className="sv-form-pair">
          <label>PAN number<input name="pan" maxLength={10} pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" title="10 characters, like ABCDE1234F" autoComplete="off" required /></label>
          <label>Name on the PAN card<input name="panName" defaultValue={old.panName} required /></label>
        </div>
        <div className="sv-uploads">{photo("panCard", "PAN card (required)", "document")}</div>
      </fieldset>

      <fieldset>
        <legend>4. Bank account for your payments</legend>
        <div className="sv-form-pair">
          <label>Account holder&apos;s name<input name="accountHolder" autoComplete="off" defaultValue={value.bank?.accountHolder} required /></label>
          <label>IFSC code<input name="ifsc" maxLength={11} autoComplete="off" defaultValue={value.bank?.ifsc} required /></label>
          <label>Account number<input name="accountNumber" inputMode="numeric" autoComplete="off" required /></label>
          <label>Account number again<input name="confirmAccountNumber" inputMode="numeric" autoComplete="off" required /></label>
        </div>
        <div className="sv-uploads">{photo("bankProof", "Cancelled cheque or passbook (required)", "document")}</div>
      </fieldset>

      <div className="sv-checks"><label><input type="checkbox" name="agreed" required /><span>These details are correct, I will sell only genuine handloom or premium fancy sarees and say truthfully which each one is, and I accept the <a className="sv-link" href="/terms-conditions#sellers" target="_blank">seller rules and terms</a>.</span></label></div>
      <div className="sv-row"><button className="sv-btn" type="submit" disabled={busy || uploading}>{uploading ? "Photos uploading…" : busy ? "Sending…" : "Send application"}</button></div>
      <p role="alert" className="sv-error">{status}</p>
    </form>
  );
}
