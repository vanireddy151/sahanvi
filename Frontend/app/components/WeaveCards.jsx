"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { collectionPhotos } from "../data/collectionPhotos";
import { api } from "../lib/session";
import { imageSrc, typePath } from "../lib/shop";
import AutoRow from "./AutoRow";

const SECONDS = 4;
const MOST_PHOTOS = 5;
const smaller = (url) => imageSrc(url).replace("/image/upload/v", "/image/upload/c_limit,w_720,q_auto,f_auto/v");

// Photos of the sarees of one type that are in stock now, newest first. They
// change one after another; `delay` keeps the cards from changing together.
function StockPhotos({ sarees, delay }) {
  const wholes = sarees.flatMap((saree) => [saree.imageUrl, saree.styledImages?.[0]]);
  const closeUps = sarees.flatMap((saree) => [saree.bodyImageUrl, saree.borderImageUrl, saree.palluImageUrl]);
  const photos = [...new Set([...wholes, ...closeUps].filter(Boolean))].slice(0, MOST_PHOTOS);
  const [shown, setShown] = useState(0);
  const loaded = useRef(1);
  loaded.current = Math.max(loaded.current, shown + 1);

  useEffect(() => {
    if (photos.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let timer;
    const first = setTimeout(() => {
      setShown(1);
      timer = setInterval(() => !document.hidden && setShown((index) => (index + 1) % photos.length), SECONDS * 1000);
    }, SECONDS * 1000 + delay);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [photos.length, delay]);

  // The next photo is loaded just before it is needed.
  return photos.map((photo, index) => (index <= loaded.current ? <img key={photo} className={index === shown % photos.length ? "is-shown" : ""} src={smaller(photo)} alt="" loading="lazy" /> : null));
}

// A card for every collection, the ones with sarees in stock first. Those show
// the real photos of what is on sale, so a new saree appears by itself as soon
// as it goes live; the others show a Sahanvi photo and say "Coming soon".
export default function WeaveCards({ types, sarees: initial, moving = false }) {
  const [sarees, setSarees] = useState(initial);
  useEffect(() => {
    // The server could not reach the shop; the browser tries again.
    if (!initial) api("/api/sarees").then(setSarees).catch(() => setSarees([]));
  }, [initial]);

  if (!sarees) return <div className="sv-weaves" aria-busy="true"><div className="sv-skeleton" /><div className="sv-skeleton" /></div>;
  const all = types.map((type) => [type, sarees.filter((saree) => saree.type === type)]).sort(([, a], [, b]) => Boolean(b.length) - Boolean(a.length));

  const cards = all.map(([type, own], index) => (
    <Link key={type} href={typePath(type)} className="sv-weave-tile">
      <span className="sv-weave-photo">{own.length ? <StockPhotos sarees={own} delay={(index % 4) * 700} /> : <img className="is-shown" src={collectionPhotos[type]} alt="" loading="lazy" />}</span>
      <b>{type}</b>
      <small>{own.length ? `${own.length} saree${own.length === 1 ? "" : "s"} in stock` : "Coming soon"}</small>
    </Link>
  ));
  // Two moving rows need enough cards to be worth moving.
  return moving && cards.length > 8 ? <AutoRow className="sv-weaves is-moving" label="collections">{cards}</AutoRow> : <div className="sv-weaves">{cards}</div>;
}
