"use client";

import { apiUrl } from "./api";

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const write = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event("sahanvi-change"));
};

export function getSession() {
  const session = read("sahanvi-auth", null);
  return session?.token && session.user ? session : null;
}

export function saveSession({ token, user }) {
  write("sahanvi-auth", { token, user });
}

export function signOut(to = "/login") {
  for (const key of ["sahanvi-auth", "sahanvi-customer-profile", "sahanvi-admin-session"]) localStorage.removeItem(key);
  sessionStorage.removeItem("sahanvi-trial-photo");
  window.location.href = to;
}

// Only same-site paths, so a crafted link cannot send someone elsewhere after
// they sign in.
export const safeReturnTo = (value) => (/^\/(?![/\\])/.test(value || "") ? value : "");

export async function api(path, { method = "GET", body, form } = {}) {
  const session = getSession();
  let response;
  try {
    response = await fetch(apiUrl(path), {
      method,
      headers: {
        ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {})
      },
      body: form || (body ? JSON.stringify(body) : undefined)
    });
  } catch {
    throw new Error("We could not connect. Check your internet and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.message || data.error || "Something went wrong. Please try again."), { status: response.status });
  }
  return data;
}

// Older carts stored the price as text such as "₹21,020" and had no quantity.
const normalise = (item) => ({
  code: item.code || "",
  name: item.name || "",
  image: item.image || "",
  price: typeof item.price === "number" ? item.price : Number(String(item.price || "").replace(/[^\d.]/g, "")) || 0,
  quantity: item.quantity || 1,
  stock: item.stock || 1
});

export const getCart = () => read("sahanvi-cart", []).map(normalise).filter((item) => item.code);
export const saveCart = (items) => write("sahanvi-cart", items);

const toItem = (saree) => ({
  code: saree.code,
  name: saree.name,
  image: saree.imageUrl,
  price: saree.price,
  quantity: 1,
  stock: saree.stock
});

export function addToCart(saree) {
  const cart = getCart();
  if (!cart.some((item) => item.code === saree.code)) saveCart([...cart, toItem(saree)]);
}

export const getWishlist = () => read("sahanvi-wishlist", []).map(normalise).filter((item) => item.code);
export const saveWishlist = (items) => write("sahanvi-wishlist", items);

export function toggleWishlist(saree) {
  const list = getWishlist();
  const saved = list.some((item) => item.code === saree.code);
  saveWishlist(saved ? list.filter((item) => item.code !== saree.code) : [...list, toItem(saree)]);
  return !saved;
}
