"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const SECONDS = 6;

// The photos are tall phone shots. On wide screens each one stands sharp at the
// left over a soft, dark copy of itself; on phones it fills the banner.
export default function HeroSlider({ slides, title, text, href, action }) {
  const track = useRef(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);

  const show = (index) => {
    const element = track.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollTo({ left: element.clientWidth * (index % slides.length), behavior: calm ? "auto" : "smooth" });
  };

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing || held || slides.length < 2) return undefined;
    const timer = setTimeout(() => show(active + 1), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [active, playing, held, slides.length]);

  return (
    <section className="sv-banner" aria-label="Featured sarees" onPointerEnter={(event) => event.pointerType === "mouse" && setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <div className="sv-banner-track" ref={track} onScroll={(event) => setActive(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}>
        {slides.map(({ src, alt, focus }, index) => (
          <div className="sv-banner-slide" key={src} aria-hidden={index !== active}>
            <img className="sv-banner-back" src={src} alt="" decoding="async" />
            <img className="sv-banner-photo" src={src} alt={alt} style={{ objectPosition: focus }} loading={index ? "lazy" : "eager"} fetchPriority={index ? "low" : "high"} />
          </div>
        ))}
      </div>
      <div className="sv-banner-copy">
        <h1>{title}</h1>
        <p>{text}</p>
        <Link href={href}>{action}</Link>
      </div>
      {slides.length > 1 ? (
        <div className="sv-banner-dots">
          {slides.map(({ src }, index) => <button type="button" key={src} aria-label={`Show photo ${index + 1}`} aria-current={index === active} onClick={() => show(index)} />)}
          <button type="button" className="sv-banner-pause" aria-label={playing ? "Pause slideshow" : "Play slideshow"} onClick={() => setPlaying(!playing)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={playing ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z"} /></svg>
          </button>
        </div>
      ) : null}
    </section>
  );
}
