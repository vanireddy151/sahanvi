"use client";

import { useEffect, useState } from "react";
import { api } from "./session";

// The chosen sarees and the photo stay in the customer's own browser, so that
// they are still there after signing in. The photo goes when the tab is closed.
const CODES = "sahanvi-trial-sarees";
const PHOTO = "sahanvi-trial-photo";
const CHANGED = "sahanvi-trial-change";

export function getChosen() {
  try {
    const codes = JSON.parse(localStorage.getItem(CODES));
    return Array.isArray(codes) ? codes : [];
  } catch {
    return [];
  }
}
export function saveChosen(codes) {
  localStorage.setItem(CODES, JSON.stringify(codes));
  window.dispatchEvent(new Event(CHANGED));
}
export const addChosen = (code) => saveChosen([code, ...getChosen().filter((other) => other !== code)]);

export const getPhoto = () => sessionStorage.getItem(PHOTO) || "";
export function savePhoto(photo) {
  try {
    if (photo) sessionStorage.setItem(PHOTO, photo);
    else sessionStorage.removeItem(PHOTO);
  } catch {
    // Too big to keep through a sign-in; it still works on this page.
  }
}

// The chosen saree codes, kept the same on every card, strip and tab.
export function useChosen() {
  const [codes, setCodes] = useState([]);
  useEffect(() => {
    const sync = () => setCodes(getChosen());
    sync();
    window.addEventListener(CHANGED, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGED, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return codes;
}

// Asked once for the whole page, however many saree cards need it.
let asking = null;
function askOffer() {
  asking ??= api("/api/tryon/config").catch(() => {
    asking = null;
    return { enabled: false };
  });
  return asking;
}

// null while asking; { enabled: false } until the shop has opened the Trial Room.
export function useOffer() {
  const [offer, setOffer] = useState(null);
  useEffect(() => {
    let open = true;
    askOffer().then((answer) => open && setOffer(answer));
    return () => { open = false; };
  }, []);
  return offer;
}
