"use client";

import { useRef, useState } from "react";
import { showcase } from "../data/showcase";

export default function Showcase() {
  const dialog = useRef(null);
  const [active, setActive] = useState(0);
  const move = (step) => setActive((active + step + showcase.length) % showcase.length);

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
      <div className={`sv-showcase-grid${(showcase.length + 3) % 5 === 0 ? " has-feature" : ""}${showcase.length % 2 ? " is-odd" : ""}`}>
        {showcase.map(({ src, alt }, index) => (
          <button type="button" key={src} aria-label={`See larger: ${alt}`} onClick={() => open(index)}><img src={src} alt="" loading="lazy" /></button>
        ))}
      </div>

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
