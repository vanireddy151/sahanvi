"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getWishlist, toggleWishlist } from "../lib/session";
import { imageSrc, money } from "../lib/shop";
import { Icon } from "./Header";

export default function ProductCard({ saree }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => setSaved(getWishlist().some((item) => item.code === saree.code)), [saree.code]);

  return (
    <article className="sv-card">
      <Link href={`/product/${encodeURIComponent(saree.code)}`}>
        <span className="sv-card-photo"><img src={imageSrc(saree.imageUrl)} alt="" loading="lazy" /></span>
        <h3>{saree.name}</h3>
        <p className="sv-card-seller">{saree.seller ? `From ${saree.seller.name}` : saree.type}</p>
        <p className="sv-price">{money(saree.price)}</p>
      </Link>
      <button type="button" className={`sv-save${saved ? " is-saved" : ""}`} aria-pressed={saved} aria-label={`Save ${saree.name}`} onClick={() => setSaved(toggleWishlist(saree))}><Icon name="heart" /></button>
    </article>
  );
}
