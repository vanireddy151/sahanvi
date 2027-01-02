"use client";

import { sahanviAddress, sahanviPhone } from "../data/address";
import { media } from "../data/media";

const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Code 39 barcode: nine bars and gaps to a letter, where "w" is a wide one.
const code39 = {
  0: "nnnwwnwnn", 1: "wnnwnnnnw", 2: "nnwwnnnnw", 3: "wnwwnnnnn", 4: "nnnwwnnnw", 5: "wnnwwnnnn", 6: "nnwwwnnnn", 7: "nnnwnnwnw", 8: "wnnwnnwnn", 9: "nnwwnnwnn",
  S: "nnwnnnwwn", H: "wnnnnwwnn", "*": "nwnnwnwnn"
};
function barcode(text) {
  let x = 0;
  const bars = [...`*${text}*`].map((letter) => {
    const drawn = [...code39[letter]].map((size, index) => {
      const width = size === "w" ? 3 : 1;
      const bar = index % 2 ? "" : `<rect x="${x}" width="${width}" height="40"/>`;
      x += width;
      return bar;
    });
    x += 1;
    return drawn.join("");
  });
  return `<svg viewBox="0 0 ${x - 1} 40" preserveAspectRatio="none">${bars.join("")}</svg>`;
}

// A page of its own, 10 by 15 cm, so nothing else on the screen is printed.
function labelPage({ part, to, from }) {
  const lines = (list) => list.filter(Boolean).map(safe).join("<br>");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${safe(part.labelNumber)}</title><style>
@page { size: 100mm 150mm; margin: 0 }
* { box-sizing: border-box; margin: 0 }
body { width: 100mm; height: 149mm; padding: 4mm; --fit: 1; font: calc(3.5mm * var(--fit))/1.35 Arial, "Nirmala UI", sans-serif; color: #000 }
main { display: flex; flex-direction: column; height: 100%; border: .5mm solid #000; border-radius: 2mm; overflow: hidden }
section { flex: none; padding: 2mm 3.5mm; border-bottom: .4mm solid #000 }
.top { display: flex; align-items: center; justify-content: space-between; gap: 3mm }
.top img { height: 14mm } .top div { text-align: right } .top b { display: block; font-size: 8.5mm; line-height: 1.1 }
.bar { padding: 2mm 7mm } .bar svg { display: block; width: 100%; height: 14mm }
.to { flex: 1 0 auto } .to b { display: block; font-size: calc(5.4mm * var(--fit)); line-height: 1.25 } .to p { font-size: calc(4.3mm * var(--fit)) }
small { display: block; font-size: 2.9mm; letter-spacing: .2mm } .note { border: 0; background: #000; color: #fff; text-align: center; font-weight: bold; -webkit-print-color-adjust: exact; print-color-adjust: exact }
</style></head><body><main>
<section class="top"><img src="${safe(media.logo)}" alt="Sahanvi"><div><small>LABEL NUMBER</small><b>${safe(part.labelNumber)}</b></div></section>
<section class="bar">${barcode(part.labelNumber)}</section>
<section class="to"><small>TO</small><b>${safe(to.name)}</b><p>${safe(to.address)}</p><p><strong>Phone: ${safe(to.phone)}</strong></p></section>
<section><small>FROM</small><strong>${safe(from.name)}</strong><br>${lines(from.lines)}<br>Phone: ${safe(from.phone)}</section>
<section><small>INSIDE (ORDER ${safe(part.orderNumber)})</small>${safe(part.items.map((item) => `${item.code} x ${item.quantity}`).join(", "))}<br>Prepaid. Do not collect cash.</section>
<section class="note">RECORD A VIDEO BEFORE OPENING.<br>No return is accepted without it.</section>
</main></body></html>`;
}

// Makes the writing smaller, a little at a time, until a long address fits.
function fit(page) {
  const box = page.querySelector("main");
  for (let size = 1; size > 0.55 && box.scrollHeight > box.clientHeight; size -= 0.05) page.body.style.setProperty("--fit", size.toFixed(2));
}

function print(label) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:-300mm;top:0;width:100mm;height:150mm;border:0";
  frame.srcdoc = labelPage(label);
  frame.onload = () => {
    fit(frame.contentDocument);
    frame.contentWindow.onafterprint = () => frame.remove();
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };
  document.body.append(frame);
}

// `seller` is empty for Sahanvi's own sarees.
export default function OrderLabel({ part, to, seller }) {
  if (!part.labelNumber) return null;
  const place = seller?.pickupAddress;
  const from = seller
    ? { name: `${seller.shopName}, for Sahanvi by Swapnavani`, lines: [place?.line, [place?.city, place?.state, place?.pincode].filter(Boolean).join(", ")], phone: seller.phone }
    : { name: "Sahanvi by Swapnavani", lines: sahanviAddress, phone: sahanviPhone };
  return (
    <div className="sv-row sv-label-row">
      <span>Label number <b>{part.labelNumber}</b></span>
      <button type="button" className="sv-btn sv-btn-quiet" onClick={() => print({ part, to, from })}>Print label</button>
    </div>
  );
}

const searchText = (order, parts) =>
  [order.orderNumber, order.razorpayOrderId, order.customerName, order.customerPhone, ...parts.flatMap((part) => [part.labelNumber, part.orderNumber, part.trackingNumber, ...part.items.flatMap((item) => [item.code, item.name])])].join(" ").toLowerCase();

export const orderMatches = (query, order, parts) => query.toLowerCase().split(/\s+/).every((word) => searchText(order, parts).includes(word));

export function OrderSearch({ value, onChange, found }) {
  return (
    <label className="sv-order-search">Find an order<input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Label number, name, phone or tracking number" />{value ? <small role="status">{found ? `${found} found` : "Nothing found. Check the number."}</small> : null}</label>
  );
}
