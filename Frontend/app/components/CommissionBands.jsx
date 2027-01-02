"use client";

import { useState } from "react";
import { money } from "../lib/shop";

const from = (bands, index) => (index ? Number(bands[index - 1].upTo || 0) + 1 : 0);

export function BandList({ bands }) {
  return (
    <ul className="sv-bands">
      {bands.map((band, index) => (
        <li key={index}>{band.upTo == null ? (index ? `Above ${money(bands[index - 1].upTo)}` : "Any price") : index ? `${money(from(bands, index))} to ${money(band.upTo)}` : `Up to ${money(band.upTo)}`}: <b>{band.rate}%</b></li>
      ))}
    </ul>
  );
}

export function BandEditor({ bands, onSave, onCancel }) {
  const [rows, setRows] = useState(bands);
  const change = (index, key, value) => setRows(rows.map((row, at) => (at === index ? { ...row, [key]: value } : row)));
  const last = rows.length - 1;

  return (
    <form className="sv-bandform" onSubmit={(event) => { event.preventDefault(); onSave(rows); }}>
      {rows.map((row, index) => (
        <div className="sv-inline" key={index}>
          {index === last ? <span className="sv-band-rest">{last ? "Any higher price" : "Any price"}</span> : <label>Saree price up to ₹<input type="number" min="1" step="1" required value={row.upTo ?? ""} onChange={(event) => change(index, "upTo", event.target.value)} /></label>}
          <label>Service fee %<input type="number" min="0" max="90" step="0.1" required value={row.rate} onChange={(event) => change(index, "rate", event.target.value)} /></label>
          {index !== last ? <button type="button" className="sv-link" onClick={() => setRows(rows.filter((_, at) => at !== index))}>Remove</button> : null}
        </div>
      ))}
      <div className="sv-row">
        <button className="sv-btn" type="submit">Save service fee</button>
        {rows.length < 10 ? <button type="button" className="sv-link" onClick={() => setRows([...rows.slice(0, last), { upTo: "", rate: "" }, rows[last]])}>Add a price band</button> : null}
        <button type="button" className="sv-link" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
