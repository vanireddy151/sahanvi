"use client";

import { useEffect, useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ProductCard from "../components/ProductCard";
import { getWishlist } from "../lib/session";

export default function WishlistPage() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const sync = () => setItems(getWishlist());
    sync();
    window.addEventListener("sahanvi-change", sync);
    return () => window.removeEventListener("sahanvi-change", sync);
  }, []);

  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title"><h1>Wishlist</h1></div>
        {items.length ? (
          <div className="sv-section sv-section-tight"><div className="sv-grid">{items.map((item) => <ProductCard key={item.code} saree={{ ...item, imageUrl: item.image }} />)}</div></div>
        ) : (
          <div className="sv-empty"><h2>Nothing saved yet</h2><p>Tap the heart on any saree to keep it here.</p><a className="sv-btn" href="/new-arrivals">See new arrivals</a></div>
        )}
      </main>
      <Footer />
    </div>
  );
}
