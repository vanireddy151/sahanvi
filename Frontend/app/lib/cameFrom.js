"use client";

// Our posts and ads add ?from=facebook-<id> to their links. It is kept for this
// visit only, and sent along with a message or an order.
const KEY = "sahanvi-came-from";

export function noteCameFrom() {
  const from = new URLSearchParams(window.location.search).get("from") || "";
  if (/^(facebook|ad)-[a-f0-9]{24}$/.test(from)) {
    try {
      sessionStorage.setItem(KEY, from);
    } catch {
      // Storage is off in this browser; everything else still works.
    }
  }
}

export function getCameFrom() {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}
