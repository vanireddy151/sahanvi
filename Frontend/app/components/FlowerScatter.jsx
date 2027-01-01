"use client";

import { useEffect, useState } from "react";

// The flower from the Sahanvi logo, drawn as lines so it is sharp at any size.
const Flower = (props) => (
  <svg viewBox="-210 -170 370 300" aria-hidden="true" fill="var(--mist)" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M-10-20C-25-50-45-60-40-90-36-125 5-130 20-160 28-130 62-115 63-85 64-65 40-50 14-18" />
    <path d="M20-10C40-45 55-68 85-66 112-64 125-40 151-38 132-18 138 18 100 22 70 25 45 18 22 8" />
    <path d="M-20-10C-35-45-50-78-85-79-112-80-122-55-145-54-125-30-128 12-95 18-70 24-42 18-20 8" />
    <path d="M-16 14C-50 18-97 22-97 55-97 85-82 95-83 116-60 105-30 112-8 92 4 78 3 50 3 22" />
    <path d="M18 14C50 18 100 22 103 52 106 80 92 95 97 114 70 105 30 112 14 92 2 78 3 50 3 22" />
    <path d="M-200 10C-160 5-115 35-118 98-165 92-200 60-200 10ZM-172 38-118 98" />
    <circle r="18" strokeWidth="9" />
    <path strokeWidth="4" d="M8-30 10-70M22-22 44-44M30-4 62-12M28 14 50 26M16 26 30 48M-12 28-24 50M-26 16-50 30M-32 0-58 2M-26-16-68-30M-14-28-26-46" />
  </svg>
);

// A loose grid with each flower moved, turned and sized by chance, so they are
// scattered but never all land in one corner.
function scatter() {
  const wide = window.innerWidth > 860;
  const [columns, rows] = wide ? [5, 3] : [3, 6];
  return Array.from({ length: columns * rows }, (_, index) => ({
    x: ((index % columns) + 0.15 + Math.random() * 0.7) * (100 / columns),
    y: (Math.floor(index / columns) + 0.15 + Math.random() * 0.7) * (100 / rows),
    row: Math.floor(index / columns),
    width: (wide ? 70 : 54) + Math.random() * (wide ? 90 : 46),
    turn: Math.round(Math.random() * 360)
  }));
}

// One loose thread through every flower: along a row, then back along the next.
// It sways between flowers, and the curve runs smoothly through each point.
function threadPath(spots) {
  const inOrder = [...spots].sort((a, b) => a.row - b.row || (a.row % 2 ? b.x - a.x : a.x - b.x));
  const points = inOrder.flatMap((spot, index) => {
    const next = inOrder[index + 1];
    const sway = (index % 2 ? 1 : -1) * (3 + (spot.turn % 5));
    return next ? [spot, { x: (spot.x + next.x) / 2, y: (spot.y + next.y) / 2 + sway }] : [spot];
  });
  const at = (index) => points[Math.min(Math.max(index, 0), points.length - 1)];
  const curves = points.slice(1).map((end, index) => {
    const [before, start, after] = [at(index - 1), at(index), at(index + 2)];
    return `C${start.x + (end.x - before.x) / 6} ${start.y + (end.y - before.y) / 6} ${end.x - (after.x - start.x) / 6} ${end.y - (after.y - start.y) / 6} ${end.x} ${end.y}`;
  });
  return `M${points[0].x} ${points[0].y}${curves.join("")}`;
}

export default function FlowerScatter() {
  const [spots, setSpots] = useState([]);
  useEffect(() => setSpots(scatter()), []);
  if (!spots.length) return null;
  return (
    <div className="sv-flowers" aria-hidden="true">
      <svg className="sv-thread" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none"><path d={threadPath(spots)} /></svg>
      {spots.map(({ x, y, width, turn }, index) => <Flower key={index} style={{ left: `${x}%`, top: `${y}%`, width, transform: `translate(-50%, -50%) rotate(${turn}deg)` }} />)}
    </div>
  );
}
