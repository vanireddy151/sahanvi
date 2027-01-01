"use client";

import { useEffect, useRef, useState } from "react";

const SECONDS = 3;

// A row that moves along one card at a time and turns back at each end. It
// waits while someone is touching, hovering or using it, and while off screen.
export default function AutoRow({ className, label, children }) {
  const row = useRef(null);
  const direction = useRef(1);
  const waitUntil = useRef(0);
  const [playing, setPlaying] = useState(true);

  function step(way) {
    const element = row.current;
    const [first, , third] = element.children;
    // The cards fill two rows, so the next column starts at the third card.
    const distance = third ? third.offsetLeft - first.offsetLeft : element.clientWidth;
    const end = element.scrollWidth - element.clientWidth;
    if (way > 0 && element.scrollLeft >= end - 4) direction.current = -1;
    else if (way < 0 && element.scrollLeft <= 4) direction.current = 1;
    else direction.current = way;
    element.scrollTo({ left: element.scrollLeft + direction.current * distance, behavior: "smooth" });
  }

  const rest = (seconds) => {
    waitUntil.current = Date.now() + seconds * 1000;
  };

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing) return undefined;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    }, { threshold: 0.3 });
    observer.observe(row.current);
    const timer = setInterval(() => {
      const busy = row.current.matches(":hover") && window.matchMedia("(hover: hover)").matches;
      if (visible && !busy && !document.hidden && !row.current.contains(document.activeElement) && Date.now() > waitUntil.current) step(direction.current);
    }, SECONDS * 1000);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [playing]);

  const manual = (way) => () => {
    rest(8);
    step(way);
  };

  return (
    <>
      <div className={className} ref={row} onPointerDown={() => rest(6)} onTouchMove={() => rest(6)} onWheel={() => rest(6)}>{children}</div>
      <div className="sv-row-controls">
        <button type="button" aria-label={`Previous ${label}`} onClick={manual(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        <button type="button" aria-label={playing ? "Stop moving" : "Start moving"} onClick={() => setPlaying(!playing)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={playing ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z"} /></svg></button>
        <button type="button" aria-label={`Next ${label}`} onClick={manual(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
      </div>
    </>
  );
}
