"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Flower from "./Flower";
import Vine from "./Vine";

const SECONDS = 6;

// The first two slides always open the banner. The others get random places
// after them, and the one that follows is never the same twice running. Kept free of
// outside names because it also runs as an inline script.
function pickOrder(count) {
  const fixed = Math.min(2, count);
  const rest = Array.from({ length: count - fixed }, (_, index) => index + fixed);
  for (let i = rest.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  try {
    if (rest.length > 1 && rest[0] === Number(localStorage.getItem("sahanvi-banner-next"))) rest.push(rest.shift());
    if (rest.length) localStorage.setItem("sahanvi-banner-next", rest[0]);
  } catch {
    // Storage can be blocked; the shuffle still works.
  }
  const places = Array.from({ length: fixed }, (_, index) => index);
  rest.forEach((slide, index) => {
    places[slide] = index + fixed;
  });
  return places;
}

// The page is cached and shared, so the order is chosen in the browser. This
// runs while the page is still loading, before anything is drawn, so nobody
// sees one photo swap for another.
const earlyScript = (count) => `(function(){var o=(${pickOrder.toString()})(${count}),s=document.currentScript.previousElementSibling.children;for(var i=0;i<s.length;i++)s[i].style.order=o[i];window.__bannerOrder=o})()`;
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

// The photos are tall phone shots. On wide screens each one stands sharp at the
// left over a soft, dark copy of itself; on phones it fills the banner.
export default function HeroSlider({ slides, title, text, href, action }) {
  const track = useRef(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const [order, setOrder] = useState(null);

  // Use the early script's order on a page load; choose a new one when arriving
  // from another page of the site, where that script does not run.
  useBeforePaint(() => {
    setOrder(window.__bannerOrder?.length === slides.length ? window.__bannerOrder : pickOrder(slides.length));
    return () => {
      delete window.__bannerOrder;
    };
  }, [slides.length]);

  const show = (index) => {
    const element = track.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollTo({ left: element.clientWidth * (index % slides.length), behavior: calm ? "auto" : "smooth" });
  };

  // A photo can bring its own words; the others share `title` and `text`.
  const shown = slides.find((_, index) => (order ? order[index] : index) === active);
  const words = shown?.title ? shown : { title, text };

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
        {slides.map(({ src, alt, focus, credit }, index) => (
          <div className="sv-banner-slide" key={src} style={order ? { order: order[index] } : undefined} aria-hidden={(order ? order[index] : index) !== active} suppressHydrationWarning>
            <img className="sv-banner-back" src={src} alt="" decoding="async" />
            <img className="sv-banner-photo" src={src} alt={alt} style={{ objectPosition: focus }} />
            {credit ? <a className="sv-banner-credit" href={credit.href} target="_blank" rel="noopener noreferrer" tabIndex={(order ? order[index] : index) === active ? 0 : -1}>{credit.text}</a> : null}
          </div>
        ))}
      </div>
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: earlyScript(slides.length) }} />
      <Vine />
      <div className="sv-banner-copy">
        <span className="sv-banner-brand"><Flower fill="none" />{words.title.includes("Sahanvi") ? null : "Sahanvi"}</span>
        <h1 key={words.title}>{words.title}</h1>
        <p key={words.text}>{words.text}</p>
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
