"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { addToCart, getCart, getWishlist, toggleWishlist } from "../lib/session";
import { imageSrc, money } from "../lib/shop";
import { Icon } from "./Header";
import { TryOnCardButton } from "./TryOnLink";

export default function ProductCard({ saree }) {
  const [saved, setSaved] = useState(false);
  const [inCart, setInCart] = useState(false);
  useEffect(() => {
    setSaved(getWishlist().some((item) => item.code === saree.code));
    setInCart(getCart().some((item) => item.code === saree.code));
  }, [saree.code]);
  const tag = saree.soldOut ? "Sold" : saree.isNewArrival ? "New arrival" : "";

  return (
    <article className="sv-card">
      <Link href={`/product/${encodeURIComponent(saree.code)}`}>
        <span className="sv-card-photo"><img src={imageSrc(saree.imageUrl)} alt="" loading="lazy" />{saree.palluImageUrl ? <img className="sv-card-second" src={imageSrc(saree.palluImageUrl)} alt="" loading="lazy" /> : null}{tag ? <span className="sv-card-tag">{tag}</span> : null}</span>
        <h3>{saree.name}</h3>
        <p className="sv-card-seller">{saree.seller ? `From ${saree.seller.name}` : saree.type}</p>
        <p className="sv-price">{money(saree.price)}</p>
      </Link>
      <button type="button" className={`sv-save${saved ? " is-saved" : ""}`} aria-pressed={saved} aria-label={`Save ${saree.name}`} onClick={() => setSaved(toggleWishlist(saree))}><Icon name="heart" /></button>
      {saree.soldOut ? null : inCart ? (
        <Link className="sv-save sv-card-bag is-in" href="/cart" aria-label={`${saree.name} is in your cart. View cart`}><Icon name="check" /></Link>
      ) : (
        <button type="button" className="sv-save sv-card-bag" aria-label={`Add ${saree.name} to cart`} onClick={() => { addToCart(saree); setInCart(true); }}><Icon name="bag" /></button>
      )}
      {saree.soldOut ? null : <TryOnCardButton saree={saree} />}
    </article>
  );
}
