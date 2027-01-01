import { API_BASE_URL, apiUrl } from "./api";

export const money = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;
export const gstFor = (item) => Math.round(item.price * item.quantity * 0.05);
export const typePath = (type) => `/${encodeURIComponent(type)}`;
export const imageSrc = (url) => (url && url.startsWith("/uploads/") ? API_BASE_URL + url : url);

// Server-side reads. `null` means the API could not be reached, which pages
// must show differently from "there are no sarees".
export async function fetchSarees() {
  try {
    const response = await fetch(apiUrl("/api/sarees"), { next: { revalidate: 60 }, signal: AbortSignal.timeout(8000) });
    const data = response.ok ? await response.json() : null;
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

export const priceBands = [
  { label: "Under ₹10,000", min: 0, max: 9999 },
  { label: "₹10,000 – ₹20,000", min: 10000, max: 20000 },
  { label: "₹20,000 – ₹30,000", min: 20001, max: 30000 },
  { label: "₹30,000 – ₹50,000", min: 30001, max: 50000 },
  { label: "Above ₹50,000", min: 50001, max: Infinity }
];
