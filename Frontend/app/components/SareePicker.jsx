"use client";

import { useState } from "react";
import { imageSrc, money } from "../lib/shop";
import { Icon } from "./Header";

// Sarees to tick, used in the Trial Room and in the popup that leads to it.
export default function SareePicker({ sarees, picked, most, onToggle, children }) {
  const [type, setType] = useState("");
  const types = [...new Set(sarees.map((saree) => saree.type))].sort();
  return (
    <>
      <div className="sv-heading">
        {children}
        <p role="status">{picked.length} of {most} chosen</p>
        {types.length > 1 ? <label>Show <select value={type} onChange={(event) => setType(event.target.value)}><option value="">All sarees</option>{types.map((name) => <option key={name}>{name}</option>)}</select></label> : null}
      </div>
      <div className="sv-pick">
        {sarees.filter((saree) => !type || saree.type === type).map((saree) => {
          const on = picked.includes(saree.code);
          return (
            <button type="button" key={saree.code} aria-pressed={on} disabled={!on && picked.length >= most} onClick={() => onToggle(saree.code)}>
              <img src={imageSrc(saree.imageUrl)} alt="" loading="lazy" />
              {on ? <span><Icon name="check" /></span> : null}
              <b>{saree.name}</b>{money(saree.price)}
            </button>
          );
        })}
      </div>
    </>
  );
}
