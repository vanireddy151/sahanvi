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

// A wooden roll wound with golden zari thread.
const ZariRoll = () => (
  <svg className="sv-zari-roll" viewBox="0 0 140 170" aria-hidden="true">
    <rect x="26" y="26" width="88" height="118" fill="#d8ab50" />
    <path d="M26 26h20v118H26zM98 26h16v118H98z" fill="#b98733" opacity=".45" />
    <path d="M58 26h12v118H58z" fill="#f6dfa2" opacity=".65" />
    <path d="M26 40l88-7M26 50l88-7M26 60l88-7M26 70l88-7M26 80l88-7M26 90l88-7M26 100l88-7M26 110l88-7M26 120l88-7M26 130l88-7M26 140l88-7" stroke="#a87423" strokeWidth="1.5" opacity=".7" />
    <rect x="10" y="8" width="120" height="20" rx="8" fill="#8a3d20" />
    <rect x="10" y="142" width="120" height="20" rx="8" fill="#8a3d20" />
    <path d="M18 13h104M18 147h104" stroke="#c97f55" strokeWidth="2.5" strokeLinecap="round" opacity=".7" />
  </svg>
);

// A loose grid with each flower moved, turned and sized by chance, so they are
// scattered but never all land in one corner. The zari roll's corner stays clear.
function scatter() {
  const wide = window.innerWidth > 860;
  const [columns, rows] = wide ? [5, 3] : [3, 6];
  return Array.from({ length: columns * rows }, (_, index) => ({
    x: ((index % columns) + 0.15 + Math.random() * 0.7) * (100 / columns),
    y: (Math.floor(index / columns) + 0.15 + Math.random() * 0.7) * (100 / rows),
    width: (wide ? 70 : 54) + Math.random() * (wide ? 90 : 46),
    turn: Math.round(Math.random() * 360)
  })).filter(({ x, y }) => !(wide ? x > 72 && y > 58 : y > 84));
}

export default function FlowerScatter() {
  const [spots, setSpots] = useState([]);
  useEffect(() => setSpots(scatter()), []);
  return (
    <div className="sv-flowers" aria-hidden="true">
      {spots.map(({ x, y, width, turn }, index) => <Flower key={index} style={{ left: `${x}%`, top: `${y}%`, width, transform: `translate(-50%, -50%) rotate(${turn}deg)` }} />)}
      <div className="sv-zari">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none"><path d="M84 46C79.5 50 79 104 69 82 64 64 68 40 71.5 54 75 74 64 98 55 86 46 74 40 52 30 70 20 90 10 60-1 78" /></svg>
        <ZariRoll />
      </div>
    </div>
  );
}
