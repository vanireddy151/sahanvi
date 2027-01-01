import Link from "next/link";
import { collectionBanners } from "../data/collectionBanners";

export default function CollectionBanner({ title, text }) {
  const { src, focus, credit } = collectionBanners[title];
  return (
    <section className="sv-cbanner">
      <img src={src} alt="" style={{ objectPosition: focus }} fetchPriority="high" />
      <div>
        <nav aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/collections">All collections</Link> / <span aria-current="page">{title}</span></nav>
        <h1>{title}</h1>
        {text ? <p>{text}</p> : null}
      </div>
      {credit ? <a className="sv-banner-credit" href={credit.href} target="_blank" rel="noopener noreferrer">{credit.text}</a> : null}
    </section>
  );
}
