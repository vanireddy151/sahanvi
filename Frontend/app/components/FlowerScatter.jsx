"use client";

import { useEffect, useState } from "react";
import Flower from "./Flower";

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
