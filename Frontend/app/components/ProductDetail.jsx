"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { addToCart, api, getCart, getWishlist, toggleWishlist } from "../lib/session";
import { imageSrc, money, typePath } from "../lib/shop";
import { TryOnButton } from "./TryOnLink";

const list = (value) => (Array.isArray(value) ? value.join(", ") : value);

export default function ProductDetail({ code, initial }) {
  const [saree, setSaree] = useState(initial);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const [inCart, setInCart] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!initial) api(`/api/sarees/code/${encodeURIComponent(code)}`).then(setSaree).catch((problem) => setError(problem.message));
    setInCart(getCart().some((item) => item.code === code));
    setSaved(getWishlist().some((item) => item.code === code));
  }, [code, initial]);

  if (error) return <div className="sv-empty"><h1>This saree did not load</h1><p>{error}</p><a className="sv-btn" href="">Try again</a></div>;
  if (!saree) return <div className="sv-empty" aria-busy="true"><p>Loading saree…</p></div>;

  const photos = [["Full saree", saree.imageUrl], ["Pallu", saree.palluImageUrl], ["Border", saree.borderImageUrl], ["Body", saree.bodyImageUrl], ...(saree.styledImages || []).map((url, index) => [`Styled by AI${index ? ` ${index + 1}` : ""}`, url])].filter(([, url]) => url);
  const details = [
    ["Kind", saree.kind],
    ["Fabric", saree.fabric],
    ["Material", list(saree.material)],
    ["Weave", list(saree.weave) || saree.style],
    ["Colour", saree.colour],
    ["Border", list(saree.border)],
    ["Zari", list(saree.zariColour) || saree.zariType],
    ["Pallu", list(saree.palluColour)],
    ["Occasion", saree.occasion],
    ["Length", saree.length],
    ["Blouse", saree.blouseStatus],
    ["Care", "Dry clean only"]
  ].filter(([, value]) => value);
  const services = [saree.fallPico && "fall and pico", saree.customBlouseStitching && "custom blouse stitching"].filter(Boolean);

  function buyNow() {
    addToCart(saree);
    window.location.href = "/cart";
  }

  return (
    <div className="sv-product">
      <div className="sv-gallery">
        <div className="sv-gallery-main"><img src={imageSrc(photos[active]?.[1])} alt={`${saree.name}, ${photos[active]?.[0].toLowerCase()}`} /></div>
        {photos[active]?.[0].startsWith("Styled") ? <p className="sv-styled-note">This photo was made by AI from the saree&apos;s real photos. Please check the colour and border in the real photos.</p> : null}
        {photos.length > 1 ? (
          <div className="sv-thumbs">
            {photos.map(([label, url], index) => (
              <button type="button" key={label} aria-pressed={index === active} onClick={() => setActive(index)}><img src={imageSrc(url)} alt="" /><span>{label}</span></button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="sv-product-copy">
        <nav className="sv-crumbs" aria-label="Breadcrumb"><Link href="/collections">All collections</Link> / <Link href={typePath(saree.type)}>{saree.type}</Link></nav>
        <h1>{saree.name}</h1>
        <p className="sv-product-price">{money(saree.price)} <small>+ 5% GST</small></p>
        {saree.seller ? <p className="sv-seller">Sold by <b>{saree.seller.name}</b>{saree.seller.city ? `, ${saree.seller.city}` : ""}</p> : null}
        {saree.description ? <p className="sv-product-text">{saree.description}</p> : null}

        {saree.soldOut ? (
          <p className="sv-note">This saree has been sold.</p>
        ) : (
          <div className="sv-buy">
            <button type="button" className="sv-btn" onClick={buyNow}>Buy now</button>
            {inCart ? <Link className="sv-btn sv-btn-quiet" href="/cart">View cart</Link> : <button type="button" className="sv-btn sv-btn-quiet" onClick={() => { addToCart(saree); setInCart(true); }}>Add to cart</button>}
          </div>
        )}
        {saree.soldOut ? null : <TryOnButton code={saree.code} />}
        <button type="button" className="sv-link" aria-pressed={saved} onClick={() => setSaved(toggleWishlist(saree))}>{saved ? "Saved to wishlist" : "Save to wishlist"}</button>

        <h2>Details</h2>
        <dl className="sv-specs">{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}<div><dt>Code</dt><dd>{saree.code}</dd></div></dl>
        {services.length ? <p>Ask us about {services.join(" and ")} for this saree. <Link className="sv-link" href="/contact">Contact us</Link></p> : null}

        <h2>Delivery and returns</h2>
        <p>Free shipping across India, with tracking by email. If something is wrong, ask for a return within 24 hours of delivery and we refund approved returns within 7 days. <b>Record a video as you open the parcel:</b> we can only accept a return with this video, and only if the saree is not used or draped and is in its Sahanvi packing. Sarees with stitching, fall or pico work cannot be returned. <Link className="sv-link" href="/return-exchange-policy">Read the policy</Link></p>
      </div>
    </div>
  );
}
