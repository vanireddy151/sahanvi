"use client";

import { useEffect, useRef, useState } from "react";
import { matches, values } from "../lib/filters";
import { money } from "../lib/shop";
import { Icon } from "./Header";

const STEP = 100;

// The ends of the slider: the cheapest and dearest saree here, plus any price
// already chosen, so that choice can always be shown.
function priceEnds(sarees, price) {
  const all = [...sarees.map((saree) => saree.price), ...(price || []).filter((value) => value > 0 && value < Infinity)];
  const low = Math.floor(Math.min(...all) / STEP) * STEP;
  const high = Math.ceil(Math.max(...all) / STEP) * STEP;
  return low === high ? [Math.max(0, low - 1000), high + 1000] : [low, high];
}

function PriceBox({ label, value, onCommit }) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      defaultValue={money(value)}
      onFocus={(event) => event.target.select()}
      onKeyDown={(event) => event.key === "Enter" && event.target.blur()}
      onBlur={(event) => {
        const typed = Number(event.target.value.replace(/[^\d]/g, ""));
        event.target.value = money(value);
        if (typed && typed !== value) onCommit(typed);
      }}
    />
  );
}

// Choices are tried out here and reach the page only when Apply is pressed.
export default function FilterPanel({ sarees, groups, selected, price, onApply, onClose }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(selected);
  const [draftPrice, setDraftPrice] = useState(price);
  const [[low, high]] = useState(() => priceEnds(sarees, price));
  const from = Math.min(Math.max(draftPrice?.[0] ?? low, low), high);
  const to = Math.max(Math.min(draftPrice?.[1] ?? high, high), low);
  const count = sarees.filter((saree) => matches(saree, draft, draftPrice)).length;
  const chosen = Object.values(draft).flat().length + (draftPrice ? 1 : 0);

  useEffect(() => dialog.current.showModal(), []);

  function setRange(start, end) {
    const range = [start <= low ? 0 : start, end >= high ? Infinity : end];
    setDraftPrice(range[0] === 0 && range[1] === Infinity ? null : range);
  }
  const setFrom = (value) => setRange(Math.min(value, to), to);
  const setTo = (value) => setRange(from, Math.max(value, from));

  const toggle = (field, option) =>
    setDraft((current) => {
      const now = current[field] || [];
      return { ...current, [field]: now.includes(option) ? now.filter((value) => value !== option) : [...now, option] };
    });

  const share = (value) => `${((value - low) / (high - low)) * 100}%`;

  return (
    <dialog ref={dialog} className="sv-filter" aria-labelledby="filter-title" onClose={onClose} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
      <div className="sv-filter-body">
        <div className="sv-filter-head">
          <div><h2 id="filter-title">Filter</h2><p role="status">{count} saree{count === 1 ? "" : "s"}</p></div>
          <button type="button" aria-label="Close filters" onClick={() => dialog.current.close()}><Icon name="close" /></button>
        </div>
        <details open>
          <summary>Price</summary>
          <div className="sv-range" style={{ "--from": share(from), "--to": share(to) }}>
            <input type="range" aria-label="Lowest price" aria-valuetext={money(from)} min={low} max={high} step={STEP} value={from} style={from >= high ? { zIndex: 2 } : undefined} onChange={(event) => setFrom(Number(event.target.value))} />
            <input type="range" aria-label="Highest price" aria-valuetext={money(to)} min={low} max={high} step={STEP} value={to} onChange={(event) => setTo(Number(event.target.value))} />
          </div>
          <div className="sv-range-boxes"><PriceBox label="Lowest price in rupees" value={from} onCommit={setFrom} key={`from${from}`} /><span>–</span><PriceBox label="Highest price in rupees" value={to} onCommit={setTo} key={`to${to}`} /></div>
        </details>
        {groups.map(([field, label, options]) => (
          <details key={field} open={Boolean(selected[field]?.length)}>
            <summary>{label}{draft[field]?.length ? <b>{draft[field].length}</b> : null}</summary>
            {options.map((option) => (
              <label key={option}><input type="checkbox" checked={(draft[field] || []).includes(option)} onChange={() => toggle(field, option)} />{option}<small>{sarees.filter((saree) => values(saree[field]).includes(option)).length}</small></label>
            ))}
          </details>
        ))}
      </div>
      <div className="sv-filter-foot">
        {chosen ? <button type="button" className="sv-link" onClick={() => { setDraft({}); setDraftPrice(null); }}>Clear all</button> : <span />}
        <button type="button" className="sv-btn" onClick={() => { onApply(draft, draftPrice); dialog.current.close(); }}>Apply</button>
      </div>
    </dialog>
  );
}
