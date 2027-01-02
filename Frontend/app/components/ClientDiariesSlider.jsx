"use client";

import { useEffect, useRef, useState } from "react";
import { resolveImageUrl } from "../lib/api";

const LAST_FIRST = "sahanvi-diary-first";

function shuffle(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export default function ClientDiariesSlider({ testimonials }) {
  const [photos, setPhotos] = useState(testimonials);

  // A new order on every visit. This runs in the browser because the page
  // itself is cached and shared by everyone.
  useEffect(() => {
    const next = shuffle(testimonials);
    try {
      // Never open on the same photo twice running, so the change is visible.
      if (next.length > 1 && next[0]._id === localStorage.getItem(LAST_FIRST)) next.push(next.shift());
      localStorage.setItem(LAST_FIRST, next[0]?._id || "");
    } catch {
      // Storage can be blocked; the shuffle still works.
    }
    setPhotos(next);
  }, [testimonials]);

  const trackRef = useRef(null);

  function slide(direction) {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector(".happy-customer-card:not(.has-words)");
    const step = card ? card.getBoundingClientRect().width + 24 : track.clientWidth * 0.8;
    track.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  return (
    <div className="happy-customers-slider">
      <button
        type="button"
        className="happy-customers-arrow happy-customers-arrow-prev"
        aria-label="Previous photos"
        onClick={() => slide(-1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>

      <div className="happy-customers-grid" ref={trackRef}>
        {photos.map((item) => (
          <div className={`happy-customer-card${item.words ? " has-words" : ""}`} key={item._id}>
            <img src={resolveImageUrl(item.imageUrl)} alt={item.caption || "A Sahanvi client"} />
            {item.words ? <div className="sv-diary-words">{item.words.map((line) => <p key={line}>{line}</p>)}</div> : null}
            {item.short ? <p className="sv-diary-short">{item.short}</p> : null}
          </div>
        ))}
      </div>

      <button
        type="button"
        className="happy-customers-arrow happy-customers-arrow-next"
        aria-label="Next photos"
        onClick={() => slide(1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    </div>
  );
}
