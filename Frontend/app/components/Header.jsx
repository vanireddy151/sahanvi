"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { media } from "../data/media";
import { menus } from "../data/navigation";
import { occasions } from "../data/sareeOptions";
import { getCart, getSession, signOut } from "../lib/session";
import { priceBands, typePath } from "../lib/shop";

const icons = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  heart: <path d="M20.8 5.9c-1.5-1.8-4.2-1.7-5.8.1L12 9.1 9 6C7.4 4.2 4.7 4.1 3.2 5.9 1.6 7.8 2 10.6 3.8 12.3L12 20l8.2-7.7c1.8-1.7 2.2-4.5.6-6.4Z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.4-4 4.3-6 8-6s6.6 2 8 6" /></>,
  bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  filter: <><path d="M4 7h9M18.5 7H20M4 12h1.5M11 12h9M4 17h7M16.5 17H20" /><circle cx="15.8" cy="7" r="2.2" /><circle cx="8.2" cy="12" r="2.2" /><circle cx="13.8" cy="17" r="2.2" /></>,
  camera: <><path d="M4 7.5h3.5L9 5h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.6" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="m5 5 14 14M19 5 5 19" />
};

const social = [
  ["Facebook", "https://www.facebook.com/people/Sahanvi-BySwapnavani/61582255929673/", <path d="M14 9h2.5V6.2h-2.5c-2 0-3.4 1.5-3.4 3.5V12H8v2.7h2.6V21h2.8v-6.3h2.4l.4-2.7h-2.8v-2c0-.6.5-1 1-1Z" />],
  ["Instagram", "https://www.instagram.com/sahanvibyswapnavani/", <><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="17.2" cy="6.8" r="1.2" /></>],
  ["WhatsApp", "https://chat.whatsapp.com/FkYxepCjCd0Bon2kS2eMZB", <path d="M12 3.5a8.4 8.4 0 0 0-7.2 12.7L3.5 20.5l4.5-1.2A8.4 8.4 0 1 0 12 3.5Zm0 1.7a6.6 6.6 0 1 1-3.4 12.3l-.4-.2-2.4.6.6-2.3-.2-.4A6.6 6.6 0 0 1 12 5.2Zm-2.3 3.3c-.2 0-.5 0-.6.3-.2.3-.7.8-.7 1.7 0 1 .7 2 .8 2.1.1.1 1.5 2.4 3.7 3.3 1.8.7 2.1.6 2.5.5.4 0 1.2-.5 1.4-1 .2-.5.2-.9.1-1-.1-.1-.4-.2-.8-.4-.4-.2-1.2-.6-1.4-.7-.2-.1-.3-.1-.5.1-.1.2-.5.7-.7.8-.1.2-.3.2-.5.1-.7-.3-1.4-.8-2-1.5-.6-.6-1-1.2-1.1-1.4-.1-.2 0-.4.1-.5.2-.2.3-.4.4-.6.1-.2 0-.4 0-.5-.1-.2-.6-1.5-.8-1.9-.1-.3-.3-.3-.5-.3Z" />]
];

export function Icon({ name }) {
  return (
    <svg className="sv-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {icons[name]}
    </svg>
  );
}

const menuPhotos = ["/assets/menu-pink-gold.jpg", media.bannerPerson2, media.homeSliderImage];
let lastPair = [];

// The first time a menu opens, the first photo is on the first card. After that
// they shuffle: two different photos, and neither card repeats its last one.
function pickPair() {
  if (!lastPair.length) {
    lastPair = menuPhotos.slice(0, 2);
    return lastPair;
  }
  const pairs = menuPhotos.flatMap((first) => menuPhotos.filter((second) => second !== first).map((second) => [first, second]));
  const fresh = pairs.filter(([first, second]) => first !== lastPair[0] && second !== lastPair[1]);
  lastPair = fresh[Math.floor(Math.random() * fresh.length)];
  return lastPair;
}

// Mounted each time a menu opens, which is when new photos are chosen.
function MenuPhotos({ onPick }) {
  const [photos, setPhotos] = useState([]);
  useLayoutEffect(() => setPhotos(pickPair()), []);
  return (
    <div className="sv-mega-tiles">
      {[["/collections", "New Collection"], ["/new-arrivals", "New Arrivals"]].map(([href, label], index) => (
        <Link key={href} href={href} onClick={onPick}><img src={photos[index]} alt="" /><span>{label}</span></Link>
      ))}
    </div>
  );
}

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState(null);
  const [cartCount, setCartCount] = useState(0);
  const [openMenu, setOpenMenu] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeTimer = useRef(null);
  const headerRef = useRef(null);

  useEffect(() => {
    const sync = () => {
      setSession(getSession());
      setCartCount(getCart().reduce((count, item) => count + item.quantity, 0));
    };
    sync();
    window.addEventListener("sahanvi-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("sahanvi-change", sync);
      window.removeEventListener("storage", sync);
      clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    setOpenMenu("");
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!openMenu && !drawerOpen) return undefined;
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !headerRef.current?.contains(event.target)) {
        setOpenMenu("");
        if (event.type === "keydown") setDrawerOpen(false);
      }
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
      document.body.style.overflow = "";
    };
  }, [openMenu, drawerOpen]);

  const hover = (name) => (event) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpenMenu(name), name ? 80 : 220);
  };

  function search(event) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get("q").trim();
    setDrawerOpen(false);
    router.push(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
  }

  const role = session?.user.role;
  const account = session
    ? [["/profile", "My orders"], role === "vendor" && ["/vendor", "Seller dashboard"], role === "admin" && ["/admin", "Admin"]].filter(Boolean)
    : [["/login", "Sign in"], ["/signup", "Register as a buyer"], ["/sell/register", "Register as a seller"]];

  return (
    <header className="sv-header" ref={headerRef}>
      <div className="sv-topline">
        <div className="sv-social">
          {social.map(([name, href, drawing]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name}><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">{drawing}</svg></a>)}
        </div>
        <p>Pan-India shipping &middot; Custom blouse stitching &middot; 24-hour returns</p>
      </div>

      <div className="sv-bar">
        <button type="button" className="sv-iconbtn sv-only-mobile" aria-label="Open menu" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}><Icon name="menu" /></button>
        <Link href="/" className="sv-logo"><img src={media.logo} alt="Sahanvi, home" /></Link>

        <nav className="sv-nav" aria-label="Sarees">
          {Object.keys(menus).map((name) => (
            <div key={name} onPointerEnter={hover(name)} onPointerLeave={hover("")}>
              <button type="button" aria-expanded={openMenu === name} onClick={() => { clearTimeout(closeTimer.current); setOpenMenu(openMenu === name ? "" : name); }}>{name}</button>
            </div>
          ))}
          <Link href="/Sahanvi%20Vintage">Sahanvi Vintage</Link>
          <Link className="sv-nav-trial" href="/try-on"><Icon name="camera" />Trial Room</Link>
        </nav>

        <div className="sv-actions">
          <span className="sv-currency sv-only-desktop">INR</span>
          <Link className="sv-iconbtn" href="/search" aria-label="Search"><Icon name="search" /></Link>
          <Link className="sv-iconbtn sv-only-desktop" href="/wishlist" aria-label="Wishlist"><Icon name="heart" /></Link>
          <div className="sv-account sv-only-desktop">
            <Link className="sv-iconbtn" href={session ? "/profile" : "/login"} aria-label="Account"><Icon name="user" /></Link>
            <div className="sv-account-menu">
              {account.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
              {session ? <button type="button" onClick={() => signOut()}>Sign out</button> : null}
            </div>
          </div>
          <Link className="sv-iconbtn" href="/cart" aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}>
            <Icon name="bag" />{cartCount ? <b className="sv-count">{cartCount}</b> : null}
          </Link>
        </div>
      </div>

      {openMenu ? (
        <div className="sv-mega" onPointerEnter={hover(openMenu)} onPointerLeave={hover("")}>
          {[
            ["Shop by type", menus[openMenu].map((type) => [typePath(type), type])],
            ["Shop by occasion", occasions.map((name) => [`/search?occasion=${encodeURIComponent(name)}`, name])],
            ["Shop by price", priceBands.map(({ label }) => [`/search?price=${encodeURIComponent(label)}`, label])]
          ].map(([title, links]) => (
            <div key={title}>
              <h2>{title}</h2>
              <ul>{links.map(([href, label]) => <li key={label}><Link href={href} onClick={() => setOpenMenu("")}>{label}</Link></li>)}</ul>
            </div>
          ))}
          <MenuPhotos key={openMenu} onPick={() => setOpenMenu("")} />
        </div>
      ) : null}

      {drawerOpen ? (
        <div className="sv-drawer-wrap">
          <button type="button" className="sv-scrim" aria-label="Close menu" onClick={() => setDrawerOpen(false)} />
          <div className="sv-drawer" role="dialog" aria-modal="true" aria-label="Menu">
            <button type="button" className="sv-iconbtn sv-drawer-close" aria-label="Close menu" autoFocus onClick={() => setDrawerOpen(false)}><Icon name="close" /></button>
            <form className="sv-searchform" onSubmit={search}><input name="q" type="search" placeholder="Search sarees" aria-label="Search sarees" /></form>
            <Link className="sv-nav-trial" href="/try-on"><Icon name="camera" />Trial Room: see sarees on you</Link>
            {Object.entries(menus).map(([name, types]) => (
              <details key={name}>
                <summary>{name}</summary>
                {types.map((type) => <Link key={type} href={typePath(type)}>{type}</Link>)}
              </details>
            ))}
            <Link href="/Sahanvi%20Vintage">Sahanvi Vintage</Link>
            <Link href="/new-arrivals">New arrivals</Link>
            <hr />
            {account.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
            <Link href="/wishlist">Wishlist</Link>
            <Link href="/sell">Sell on Sahanvi</Link>
            {session ? <button type="button" onClick={() => signOut()}>Sign out</button> : null}
          </div>
        </div>
      ) : null}
    </header>
  );
}
