"use client";

import { useState } from "react";

// Nothing is loaded from Instagram, and it sets no cookies, until play is pressed.
export default function Reel({ id, poster, title, onPlay }) {
  const [playing, setPlaying] = useState(false);
  if (playing) {
    return <iframe className="sv-reel-frame" src={`https://www.instagram.com/p/${id}/embed/`} title={`Instagram video: ${title}`} allow="autoplay; encrypted-media; fullscreen" scrolling="no" autoFocus />;
  }
  return (
    <button type="button" className="sv-reel-cover" aria-label={`Play Instagram video: ${title}`} onClick={() => { setPlaying(true); onPlay?.(); }}>
      <img src={poster} alt="" loading="lazy" />
      <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#fffaf2" /><path d="M26 20v24l19-12z" fill="#74351f" /></svg>
    </button>
  );
}
