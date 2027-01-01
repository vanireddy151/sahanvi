"use client";

import { useEffect, useState } from "react";
import { api } from "./session";

// The chosen sarees and the photo stay in the customer's own browser, so that
// they are still there after signing in. The photo goes when the tab is closed.
const CODES = "sahanvi-trial-sarees";
const PHOTO = "sahanvi-trial-photo";

export function getChosen() {
  try {
    const codes = JSON.parse(localStorage.getItem(CODES));
    return Array.isArray(codes) ? codes : [];
  } catch {
    return [];
  }
}
export const saveChosen = (codes) => localStorage.setItem(CODES, JSON.stringify(codes));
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

// null while asking; { enabled: false } until the shop has opened the Trial Room.
export function useOffer() {
  const [offer, setOffer] = useState(null);
  useEffect(() => {
    api("/api/tryon/config").then(setOffer).catch(() => setOffer({ enabled: false }));
  }, []);
  return offer;
}
