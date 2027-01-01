"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/session";
import { filterFields, matches, values } from "../lib/filters";
import { money, priceBands } from "../lib/shop";
import FilterPanel from "./FilterPanel";
import { Icon } from "./Header";
import ProductCard from "./ProductCard";

const bandRange = (label) => {
  const band = priceBands.find((item) => item.label === label);
  return band ? [band.min, band.max] : null;
};
const priceLabel = ([from, to]) => (!from ? `Up to ${money(to)}` : to === Infinity ? `${money(from)} and above` : `${money(from)} – ${money(to)}`);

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
  const [range, setRange] = useState(() => bandRange(price));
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

  // A page for one saree type does not ask for the type again.
  const groups = filterFields
    .filter(([field]) => !type || field !== "type")
    .map(([field, label]) => [field, label, [...new Set([...inScope.flatMap((saree) => values(saree[field])), ...(selected[field] || [])])].sort()])
    .filter(([, , options]) => options.length);

  const visible = inScope.filter((saree) => matches(saree, selected, range)).sort((a, b) => (sort === "low" ? a.price - b.price : sort === "high" ? b.price - a.price : 0));

  const chips = Object.entries(selected).flatMap(([field, options]) => options.map((option) => [field, option]));
  const activeCount = chips.length + (range ? 1 : 0);
  const clear = () => {
    setSelected({});
    setRange(null);
  };
  const drop = (field, option) => setSelected((current) => ({ ...current, [field]: current[field].filter((value) => value !== option) }));

  if (error) return <div className="sv-empty"><h2>The sarees did not load</h2><p>{error}</p><button type="button" className="sv-btn" onClick={load}>Try again</button></div>;
  if (!sarees) return <div className="sv-shop"><div className="sv-grid" aria-busy="true" aria-label="Loading sarees">{[1, 2, 3, 4].map((key) => <div className="sv-skeleton" key={key} />)}</div></div>;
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
      <div className="sv-shop-bar">
        <button type="button" className="sv-filter-open" aria-haspopup="dialog" onClick={() => setFiltersOpen(true)}><span><Icon name="filter" /></span>Show filters{activeCount ? ` (${activeCount})` : ""}</button>
        <p role="status">{visible.length} saree{visible.length === 1 ? "" : "s"}</p>
        <label>Sort by <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest</option><option value="low">Price, low to high</option><option value="high">Price, high to low</option></select></label>
      </div>
      {activeCount ? (
        <div className="sv-chips">
          {range ? <button type="button" aria-label={`Remove filter: ${priceLabel(range)}`} onClick={() => setRange(null)}>{priceLabel(range)}<Icon name="close" /></button> : null}
          {chips.map(([field, option]) => <button type="button" key={field + option} aria-label={`Remove filter: ${option}`} onClick={() => drop(field, option)}>{option}<Icon name="close" /></button>)}
          <button type="button" className="sv-link" onClick={clear}>Clear all</button>
        </div>
      ) : null}
      {visible.length ? (
        <div className="sv-grid">{visible.map((saree) => <ProductCard key={saree.code} saree={saree} />)}</div>
      ) : (
        <div className="sv-empty"><h2>No sarees match these filters</h2><button type="button" className="sv-btn" onClick={clear}>Clear filters</button></div>
      )}
      {filtersOpen ? <FilterPanel sarees={inScope} groups={groups} selected={selected} price={range} onClose={() => setFiltersOpen(false)} onApply={(filters, price) => { setSelected(filters); setRange(price); }} /> : null}
    </div>
  );
}
