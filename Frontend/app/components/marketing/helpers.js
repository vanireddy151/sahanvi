import { api } from "../../lib/session";

export const when = (value) => new Date(value).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const clock = (value) => new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

const two = (number) => String(number).padStart(2, "0");
export const dayKey = (value) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};
export const timeKey = (value) => `${two(new Date(value).getHours())}:${two(new Date(value).getMinutes())}`;

export const small = (url) => (url?.includes("/image/upload/") ? url.replace("/upload/", "/upload/c_fill,g_auto,w_300,h_300,q_auto,f_auto/") : url);
// A still picture from a Cloudinary video.
export const still = (url) => url.replace("/upload/", "/upload/so_1,w_500,q_auto/").replace(/\.\w+$/, ".jpg");
export const cover = (post) => (post.kind === "reel" ? still(post.media[0].url) : small(post.media[0].url));

export const sareePhotos = (saree) => [...new Set([saree.imageUrl, saree.palluImageUrl, saree.borderImageUrl, saree.bodyImageUrl, ...(saree.styledImages || [])])].filter((url) => url?.startsWith("https://res.cloudinary.com/"));

const tag = (words) => `#${words.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase()}`;
export function captionFor(saree) {
  const about = saree.description?.trim();
  return [
    saree.name,
    about ? (about.length > 400 ? `${about.slice(0, 400).replace(/\s\S*$/, "")}…` : about) : "",
    [`₹${saree.price.toLocaleString("en-IN")}`, `Code ${saree.code}`, saree.fabric, saree.kind].filter(Boolean).join(" | "),
    "To order, visit www.sahanvi.com or send us a message."
  ].filter(Boolean).join("\n\n");
}
export const tagsFor = (saree) => [...new Set(["Sahanvi by Swapnavani", saree?.type, saree?.occasion && `${saree.occasion} saree`, "Handloom sarees", "Saree lovers", "Indian sarees"].filter(Boolean).map(tag))].join(" ");

export const measure = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve({ url, width: image.naturalWidth, height: image.naturalHeight });
  image.onerror = () => reject(new Error("This photo could not be opened."));
  image.src = url;
});

export async function goConnect(ads) {
  const { url } = await api("/api/marketing/connect", { method: "POST", body: { ads } });
  window.location.href = url;
}
