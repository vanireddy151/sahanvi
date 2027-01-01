"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/session";
import { priceBands } from "../lib/shop";
import ProductCard from "./ProductCard";

const filterFields = [
  ["kind", "Handloom or fancy"],
  ["type", "Saree type"],
  ["colour", "Colour"],
  ["occasion", "Occasion"],
  ["material", "Material"],
  ["design", "Design"],
  ["border", "Border"],
  ["zariColour", "Zari"],
  ["weave", "Weave"]
];

const values = (value) => (Array.isArray(value) ? value : value ? [value] : []);

const searchable = (saree) =>
  [saree.name, saree.code, saree.category, saree.fabric, saree.description, saree.seller?.name, ...filterFields.flatMap(([field]) => values(saree[field]))]
    .join(" ")
    .toLowerCase();

// `initial` is null when the server could not reach the API; the browser then
// tries for itself, because the API host may simply have been asleep.
export default function CollectionShop({ initial, type, newOnly = false, query = "", price = "", occasion = "" }) {
  const [sarees, setSarees] = useState(initial);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(occasion ? { occasion: [occasion] } : {});
  const [band, setBand] = useState(price);
  const [sort, setSort] = useState("newest");
  const [filtersOpen, setFiltersOpen] = useState(false);

  function load() {
    setError("");
    api("/api/sarees").then(setSarees).catch((problem) => setError(problem.message));
  }
  useEffect(() => {
    if (!initial) load();
  }, [initial]);

  const inScope = useMemo(
    () =>
      (sarees || [])
        .filter((saree) => !type || saree.type === type || saree.category === type)
        .filter((saree) => !newOnly || saree.isNewArrival !== false)
        .filter((saree) => query.toLowerCase().split(/\s+/).every((word) => searchable(saree).includes(word))),
    [sarees, type, newOnly, query]
  );

  const groups = filterFields
    .map(([field, label]) => [field, label, [...new Set([...inScope.flatMap((saree) => values(saree[field])), ...(selected[field] || [])])].sort()])
    .filter(([field, , options]) => options.length > 1 || selected[field]?.length);

  const range = priceBands.find(({ label }) => label === band);
  const visible = inScope
    .filter((saree) => Object.entries(selected).every(([field, wanted]) => !wanted.length || values(saree[field]).some((value) => wanted.includes(value))))
    .filter((saree) => !range || (saree.price >= range.min && saree.price <= range.max))
    .sort((a, b) => (sort === "low" ? a.price - b.price : sort === "high" ? b.price - a.price : 0));

  const activeCount = Object.values(selected).flat().length + (range ? 1 : 0);
  const clear = () => {
    setSelected({});
    setBand("");
  };
  const toggle = (field, option) =>
    setSelected((current) => {
      const now = current[field] || [];
      return { ...current, [field]: now.includes(option) ? now.filter((value) => value !== option) : [...now, option] };
    });

  if (error) return <div className="sv-empty"><h2>The sarees did not load</h2><p>{error}</p><button type="button" className="sv-btn" onClick={load}>Try again</button></div>;
  if (!sarees) return <div className="sv-grid" aria-busy="true" aria-label="Loading sarees">{[1, 2, 3, 4].map((key) => <div className="sv-skeleton" key={key} />)}</div>;
  if (!inScope.length) {
    return (
      <div className="sv-empty">
        <h2>{query ? `Nothing matches “${query}”` : "No sarees here just yet"}</h2>
        <p>{query ? "Try a weave, a colour or a saree code." : "New pieces are added as they come off the loom."}</p>
        <a className="sv-btn" href="/new-arrivals">See new arrivals</a>
      </div>
    );
  }

  return (
    <div className="sv-shop">
      <aside className={`sv-filters${filtersOpen ? " is-open" : ""}`} aria-label="Filters">
        <div className="sv-filters-head">
          <h2>Filters</h2>
          {activeCount ? <button type="button" className="sv-link" onClick={clear}>Clear all</button> : null}
        </div>
        <details open>
          <summary>Price</summary>
          {priceBands.map(({ label }) => (
            <label key={label}><input type="radio" name="price" checked={band === label} onChange={() => setBand(label)} onClick={() => band === label && setBand("")} />{label}</label>
          ))}
        </details>
        {groups.map(([field, label, options], index) => (
          <details key={field} open={index < 3}>
            <summary>{label}</summary>
            {options.map((option) => (
              <label key={option}><input type="checkbox" checked={(selected[field] || []).includes(option)} onChange={() => toggle(field, option)} />{option}</label>
            ))}
          </details>
        ))}
        <button type="button" className="sv-btn sv-filters-done" onClick={() => setFiltersOpen(false)}>Show {visible.length} saree{visible.length === 1 ? "" : "s"}</button>
      </aside>

      <div>
        <div className="sv-shop-bar">
          <p role="status">{visible.length} saree{visible.length === 1 ? "" : "s"}</p>
          <button type="button" className="sv-btn sv-btn-quiet sv-filters-toggle" onClick={() => setFiltersOpen(true)}>Filters{activeCount ? ` (${activeCount})` : ""}</button>
          <label>Sort by <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest</option><option value="low">Price, low to high</option><option value="high">Price, high to low</option></select></label>
        </div>
        {visible.length ? (
          <div className="sv-grid">{visible.map((saree) => <ProductCard key={saree.code} saree={saree} />)}</div>
        ) : (
          <div className="sv-empty"><h2>No sarees match these filters</h2><button type="button" className="sv-btn" onClick={clear}>Clear filters</button></div>
        )}
      </div>
    </div>
  );
}
