import Link from "next/link";
import { fabrics } from "../data/fabrics";

export default function Fabrics() {
  return (
    <section className="sv-section sv-fabrics">
      <div className="sv-heading"><div><h2>Our Fabrics</h2><p className="sv-tagline">Look closely at every weave, thread and border</p></div></div>
      <div className="sv-fabric-grid">
        {fabrics.map(({ name, href, src, focus, credit }) => (
          <div key={name}>
            <Link href={href}><img src={src} alt="" loading="lazy" style={{ objectPosition: focus }} /><span>{name}</span></Link>
            {credit ? <a className="sv-banner-credit" href={credit.href} target="_blank" rel="noopener noreferrer">{credit.text}</a> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
