"use client";

import { useEffect, useRef, useState } from "react";
import { showcase } from "../data/showcase";

// On phones the photos stand in two rows and glide along without stopping.
// They are there twice, so the row can start again without anyone noticing.
const GLIDE = 32;
// An odd number would put the second set in the wrong rows, so it takes two.
const SETS = showcase.length % 2 ? 2 : 1;
const again = Array.from({ length: SETS * 2 - 1 }, () => showcase).flat();

export default function Showcase() {
  const dialog = useRef(null);
  const row = useRef(null);
  const [moving, setMoving] = useState(true);
  const [active, setActive] = useState(0);
  const move = (step) => setActive((active + step + showcase.length) % showcase.length);

  useEffect(() => {
    const phone = window.matchMedia("(max-width: 860px)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const box = row.current;
    if (!moving || calm) return undefined;
    let frame = 0;
    let last = 0;
    let place = box.scrollLeft;
    let waitUntil = 0;
    let touching = false;

    function step(now) {
      const time = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (touching || now < waitUntil || dialog.current.open || !phone.matches) {
        place = box.scrollLeft;
      } else {
        place += GLIDE * time;
      }
      // One whole set of photos; going back by it changes nothing on screen.
      const set = box.children[showcase.length * SETS].offsetLeft - box.children[0].offsetLeft;
      if (phone.matches && place >= set) {
        place -= set;
        box.scrollLeft = place;
      } else if (!touching && now >= waitUntil && phone.matches) {
        box.scrollLeft = place;
      }
      frame = requestAnimationFrame(step);
    }

    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    });
    seen.observe(box);
    const hold = () => {
      touching = true;
    };
    const letGo = () => {
      touching = false;
      waitUntil = performance.now() + 2500;
    };
    const listeners = { touchstart: hold, touchend: letGo, touchcancel: letGo, wheel: letGo };
    for (const [name, run] of Object.entries(listeners)) box.addEventListener(name, run, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      for (const [name, run] of Object.entries(listeners)) box.removeEventListener(name, run);
    };
  }, [moving]);

  function open(index) {
    setActive(index);
    dialog.current.showModal();
  }

  function onKeyDown(event) {
    if (event.key === "ArrowRight") move(1);
    if (event.key === "ArrowLeft") move(-1);
  }

  return (
    <section className="sv-showcase">
      <h2>Our Collection Showcase</h2>
      <p className="sv-tagline">Sarees we love, and how they look when worn</p>
      <div ref={row} className={`sv-showcase-grid${(showcase.length + 3) % 5 === 0 ? " has-feature" : ""}`}>
        {showcase.map(({ src, alt }, index) => (
          <button type="button" key={src} aria-label={`See larger: ${alt}`} onClick={() => open(index)}><img src={src} alt="" loading="lazy" /></button>
        ))}
        {again.map(({ src }, index) => (
          <button type="button" key={index} className="is-again" aria-hidden="true" tabIndex={-1} onClick={() => open(index % showcase.length)}><img src={src} alt="" loading="lazy" /></button>
        ))}
      </div>
      <button type="button" className="sv-showcase-pause" aria-label={moving ? "Stop moving" : "Start moving"} onClick={() => setMoving(!moving)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={moving ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z"} /></svg></button>

      <dialog ref={dialog} className="sv-lightbox" aria-label="Saree photo" onKeyDown={onKeyDown} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
        <img src={showcase[active].src} alt={showcase[active].alt} />
        <div>
          <button type="button" onClick={() => move(-1)}>Previous</button>
          <span>{active + 1} of {showcase.length}</span>
          <button type="button" onClick={() => move(1)}>Next</button>
          <button type="button" onClick={() => dialog.current.close()}>Close</button>
        </div>
      </dialog>
    </section>
  );
}
