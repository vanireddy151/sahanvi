"use client";

import { useEffect, useRef } from "react";

const THICK = [-1.5, -0.75, 0, 0.75, 1.5];

const MOST = 62;
const SWAY = 44;

// The front of the visiting card in 3D. It sways from side to side by itself and
// can be turned by dragging or with the arrow keys, but never far enough to show
// its back.
export default function OrbitCard() {
  const stage = useRef(null);
  const card = useRef(null);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const view = { y: -24, x: 8, speed: 0, held: false, wait: 0, clock: Math.asin(-24 / SWAY) };
    const turnTo = (angle) => {
      view.y = Math.max(-MOST, Math.min(MOST, angle));
    };
    let frame = 0;
    let last = 0;

    function draw() {
      const turn = (view.y * Math.PI) / 180;
      card.current.style.transform = `rotateX(${view.x}deg) rotateY(${view.y}deg)`;
      card.current.style.setProperty("--shine", `${50 + Math.sin(turn) * 75}%`);
      stage.current.style.setProperty("--spread", 0.25 + 0.75 * Math.abs(Math.cos(turn)));
    }

    function step(now) {
      const time = Math.min((now - last) / 1000 || 0, 0.05);
      last = now;
      if (!view.held) {
        turnTo(view.y + view.speed * time);
        view.speed *= 0.04 ** time;
        view.x += (8 - view.x) * Math.min(1, time * 2);
        view.wait -= time;
        if (!calm && view.wait <= 0) {
          // Glides back into the sway from wherever it was left.
          view.clock += time * 0.75;
          turnTo(view.y + (SWAY * Math.sin(view.clock) - view.y) * Math.min(1, time * 2.5));
        }
      }
      draw();
      frame = requestAnimationFrame(step);
    }

    // Only works while it can be seen.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    });
    seen.observe(stage.current);

    let from = null;
    const box = stage.current;
    const down = (event) => {
      from = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      Object.assign(view, { held: true, speed: 0 });
      box.setPointerCapture(event.pointerId);
    };
    const move = (event) => {
      if (!from) return;
      const across = (event.clientX - from.x) * 0.55;
      turnTo(view.y + across);
      view.x = Math.max(-35, Math.min(35, view.x - (event.clientY - from.y) * 0.25));
      view.speed = across / Math.max((event.timeStamp - from.time) / 1000, 0.008);
      from = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    };
    const up = (event) => {
      if (!from) return;
      // No spin if it was held still before letting go.
      if (event.timeStamp - from.time > 90) view.speed = 0;
      view.speed = Math.max(-700, Math.min(700, view.speed));
      from = null;
      Object.assign(view, { held: false, wait: 1.6 });
    };
    const key = (event) => {
      const turn = { ArrowLeft: -30, ArrowRight: 30 }[event.key];
      if (!turn) return;
      event.preventDefault();
      turnTo(view.y + turn);
      Object.assign(view, { speed: 0, wait: 4 });
    };
    const listeners = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, keydown: key };
    for (const [name, run] of Object.entries(listeners)) box.addEventListener(name, run);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      for (const [name, run] of Object.entries(listeners)) box.removeEventListener(name, run);
    };
  }, []);

  return (
    <div className="sv-orbit" ref={stage} tabIndex={0} role="group" aria-label="Sahanvi by Swapnavani visiting card in 3D. Drag it, or use the left and right arrow keys, to turn it.">
      <div className="sv-orbit-card" ref={card}>
        {THICK.map((depth) => <i key={depth} style={{ transform: `translateZ(${depth}px)` }} />)}
        <img className="sv-orbit-side" src="/assets/contact/sahanvi-card.jpg" width="1280" height="744" alt="Front of the card, with the Sahanvi by Swapnavani logo" draggable={false} />
        <b />
      </div>
    </div>
  );
}
