"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { money } from "../lib/shop";
import Reel from "./Reel";

const Arrow = ({ label, path, side, onClick }) => (
  <button type="button" className={`sv-reel-arrow is-${side}`} aria-label={label} onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </button>
);

const SECONDS = 6;

// One video at a time. It moves to the next by itself, but never while a video
// is playing, or while someone is pointing at it, using it or has paused it.
// Changing slide removes the last one, which stops it.
export default function ReelSlider({ reels }) {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const box = useRef(null);
  const playing = useRef(false);
  const waitUntil = useRef(0);
  const reel = reels[active];

  const show = (index) => {
    playing.current = false;
    setActive((index + reels.length) % reels.length);
  };
  // Chosen by hand: give them time to look.
  const choose = (index) => {
    waitUntil.current = Date.now() + 12000;
    show(index);
  };

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAuto(false);
  }, []);

  useEffect(() => {
    if (!auto || reels.length < 2) return undefined;
    // Ready before its turn, so the slide never opens empty.
    new Image().src = reels[(active + 1) % reels.length].poster;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    }, { threshold: 0.4 });
    observer.observe(box.current);
    const timer = setInterval(() => {
      const pointing = window.matchMedia("(hover: hover)").matches && box.current.matches(":hover");
      if (visible && !pointing && !playing.current && !document.hidden && !box.current.querySelector(":focus-visible") && Date.now() > waitUntil.current) show(active + 1);
    }, SECONDS * 1000);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [auto, active, reels.length]);

  return (
    <div className="sv-reel-slider" ref={box} role="group" aria-roledescription="carousel" aria-label="Saree videos">
      <article key={reel.id} aria-live={auto ? "off" : "polite"}>
        <Reel id={reel.id} poster={reel.poster} title={reel.title} onPlay={() => { playing.current = true; }} />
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
          <Arrow label="Previous video" side="prev" path="M15 4l-8 8 8 8" onClick={() => choose(active - 1)} />
          <Arrow label="Next video" side="next" path="M9 4l8 8-8 8" onClick={() => choose(active + 1)} />
          <div className="sv-reel-dots">{reels.map(({ id, title }, index) => <button type="button" key={id} aria-label={`Show video ${index + 1}: ${title}`} aria-current={index === active} onClick={() => choose(index)} />)}
            <button type="button" className="sv-reel-pause" aria-label={auto ? "Stop moving" : "Start moving"} onClick={() => setAuto(!auto)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={auto ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z"} /></svg></button>
          </div>
        </>
      ) : null}
    </div>
  );
}
