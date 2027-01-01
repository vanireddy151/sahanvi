import Link from "next/link";
import Header from "./components/Header";
import Footer from "./components/Footer";
import HeroSlider from "./components/HeroSlider";
import HeroVideo from "./components/HeroVideo";
import ProductCard from "./components/ProductCard";
import Weave from "./components/Weave";
import ClientDiariesSlider from "./components/ClientDiariesSlider";
import { media } from "./data/media";
import { apiUrl } from "./lib/api";
import { fetchSarees, typePath } from "./lib/shop";

const featured = ["Kanjivaram Silks", "Pochampally", "Banaras Silks", "Gadwal Pattu", "Paithani Silk", "Ikkat", "Organza", "Uppada Silk"];

// `focus` keeps the face and saree in view when the photo is cropped.
const banner = [
  { src: media.homeSliderImage, alt: "A woman in an indigo Banaras silk saree with a magenta edge, beside a painted cartwheel", focus: "50% 52%" },
  { src: media.bannerPerson2, alt: "A woman in a silver and gold silk saree with a navy border", focus: "60% 50%" },
  { src: media.bannerPerson, alt: "A woman in a pink silk saree with a silver zari border", focus: "50% 30%" }
];

export const revalidate = 60;

async function getTestimonials() {
  try {
    const response = await fetch(apiUrl("/api/testimonials"), { next: { revalidate: 60 }, signal: AbortSignal.timeout(8000) });
    const data = response.ok ? await response.json() : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const [sarees, testimonials] = await Promise.all([fetchSarees(), getTestimonials()]);
  const arrivals = (sarees || []).filter((saree) => saree.isNewArrival !== false).slice(0, 8);

  return (
    <div className="sv-page">
      <Header />
      <main>
        <HeroSlider
          slides={banner}
          title="Handloom sarees from the people who weave them"
          text="Kanjivaram, Gadwal, Pochampally and premium fancy sarees, chosen by Sahanvi."
          href="/collections"
          action="Explore collection"
        />

        <section className="sv-section">
          <div className="sv-heading"><h2>Shop by weave</h2><Link className="sv-link" href="/collections">See all weaves</Link></div>
          <div className="sv-weaves sv-weaves-home">
            {featured.map((type) => <Link key={type} href={typePath(type)} className="sv-weave-tile"><Weave type={type} /><span>{type}</span></Link>)}
          </div>
        </section>

        {arrivals.length ? (
          <section className="sv-section">
            <div className="sv-heading"><h2>New arrivals</h2><Link className="sv-link" href="/new-arrivals">See all</Link></div>
            <div className="sv-grid">{arrivals.map((saree) => <ProductCard key={saree.code} saree={saree} />)}</div>
          </section>
        ) : null}

        <section className="sv-story">
          <div className="sv-story-video"><HeroVideo src={media.storyVideo} /></div>
          <div>
            <h2>Every saree is checked before you see it</h2>
            <p>Sellers send us photos of the body, border and pallu. We look at each listing before it goes on the site. If something is wrong when your saree arrives, you can ask for a return within 24 hours.</p>
            <Link className="sv-link" href="/about">About Sahanvi</Link>
          </div>
        </section>

        {testimonials.length ? (
          <section className="sv-section">
            <div className="sv-heading"><h2>Client diaries</h2></div>
            <ClientDiariesSlider testimonials={testimonials} />
          </section>
        ) : null}

        <section className="sv-sellband">
          <div>
            <h2>Do you weave or sell handloom or premium fancy sarees?</h2>
            <p>List them on Sahanvi. We bring the customers and collect the payment, you dispatch the saree, and the money goes to your bank account.</p>
          </div>
          <Link className="sv-btn sv-btn-light" href="/sell">Start selling</Link>
        </section>
      </main>
      <Footer />
    </div>
  );
}
