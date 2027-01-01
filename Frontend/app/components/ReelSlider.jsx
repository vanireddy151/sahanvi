"use client";

import Link from "next/link";
import { useState } from "react";
import { money } from "../lib/shop";
import Reel from "./Reel";

const Arrow = ({ label, path, side, onClick }) => (
  <button type="button" className={`sv-reel-arrow is-${side}`} aria-label={label} onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </button>
);

// One video at a time. Changing slide removes the last one, which stops it.
export default function ReelSlider({ reels }) {
  const [active, setActive] = useState(0);
  const reel = reels[active];
  const move = (step) => setActive((active + step + reels.length) % reels.length);

  return (
    <div className="sv-reel-slider" role="group" aria-roledescription="carousel" aria-label="Saree videos">
      <article key={reel.id} aria-live="polite">
        <Reel id={reel.id} poster={reel.poster} title={reel.title} />
        <div>
          <h3>{reel.title}</h3>
          <p>{reel.text}</p>
          {reel.price ? <p className="sv-reel-price">{money(reel.price)} <small>+ 5% GST</small></p> : null}
          <div className="sv-row">
            {reel.price
              ? <Link className="sv-btn" href={`/product/${encodeURIComponent(reel.code)}`}>See this saree</Link>
              : <Link className="sv-btn sv-btn-quiet" href={`/contact?about=${encodeURIComponent(reel.title)}`}>{reel.ask || "Ask about this saree"}</Link>}
            <a className="sv-link" href={`https://www.instagram.com/p/${reel.id}/`} target="_blank" rel="noopener noreferrer">View on Instagram</a>
          </div>
        </div>
      </article>
      {reels.length > 1 ? (
        <>
          <Arrow label="Previous video" side="prev" path="M15 4l-8 8 8 8" onClick={() => move(-1)} />
          <Arrow label="Next video" side="next" path="M9 4l8 8-8 8" onClick={() => move(1)} />
          <div className="sv-reel-dots">{reels.map(({ id, title }, index) => <button type="button" key={id} aria-label={`Show video ${index + 1}: ${title}`} aria-current={index === active} onClick={() => setActive(index)} />)}</div>
        </>
      ) : null}
    </div>
  );
}
