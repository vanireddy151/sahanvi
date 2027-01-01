"use client";

import { useEffect, useRef, useState } from "react";

// Loads and plays only while it is on screen, and starts silent.
export default function StoryVideo({ src, poster }) {
  const video = useRef(null);
  const [near, setNear] = useState(false);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    const element = video.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true);
        if (!calm) element.play().catch(() => {});
      } else {
        element.pause();
      }
    }, { threshold: 0.25 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (near && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) video.current.play().catch(() => {});
  }, [near]);

  function toggleSound() {
    video.current.muted = sound;
    video.current.play().catch(() => {});
    setSound(!sound);
  }

  return (
    <div className="sv-story-video">
      <video ref={video} src={near ? src : undefined} poster={poster} muted loop playsInline preload="none" aria-label="The Sahanvi team talking about their sarees" />
      <button type="button" onClick={toggleSound}>{sound ? "Sound off" : "Play with sound"}</button>
    </div>
  );
}
