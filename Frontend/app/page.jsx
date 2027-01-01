import Link from "next/link";
import Header from "./components/Header";
import Footer from "./components/Footer";
import HeroSlider from "./components/HeroSlider";
import Reel from "./components/Reel";
import Showcase from "./components/Showcase";
import StoryVideo from "./components/StoryVideo";
import ProductCard from "./components/ProductCard";
import WeaveCards from "./components/WeaveCards";
import ClientDiariesSlider from "./components/ClientDiariesSlider";
import { diaries } from "./data/diaries";
import { media } from "./data/media";
import { reels } from "./data/reels";
import { apiUrl } from "./lib/api";
import { fetchSarees, money } from "./lib/shop";

const featured = ["Kanjivaram Silks", "Pochampally", "Banaras Silks", "Gadwal Pattu", "Paithani Silk", "Ikkat", "Organza", "Uppada Silk"];

// `focus` keeps the face and saree in view when the photo is cropped.
const banner = [
  { src: media.welcomeImage, alt: "The Sahanvi by Swapnavani sign decorated with marigold garlands and baskets of flowers", focus: "50% 30%" },
  {
    src: "/assets/traditional-handloom.jpg",
    alt: "A traditional wooden handloom strung with bright orange silk threads, with daylight from a window behind it",
    focus: "50% 62%",
    credit: { text: "Photo: Selvaganesh17, CC BY-SA 3.0", href: "https://commons.wikimedia.org/wiki/File:Silk_Handloom_Salem_TN_-_5.jpg" }
  },
  { src: media.homeSliderImage, alt: "A woman in an indigo Banaras silk saree with a magenta edge, beside a painted cartwheel", focus: "50% 38%" },
  { src: media.bannerPerson2, alt: "A woman in a silver and gold silk saree with a navy border", focus: "60% 33%" },
  { src: media.bannerPerson, alt: "A woman in a pink silk saree with a silver zari border", focus: "50% 24%" }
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
  const [sarees, uploaded] = await Promise.all([fetchSarees(), getTestimonials()]);
  const testimonials = [...diaries, ...uploaded];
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

        <section className="sv-section sv-weaver">
          <div className="sv-heading"><div><h2>Our Weaver Collections</h2><p className="sv-tagline">Welcome to the world of elegance and craftsmanship</p></div><Link className="sv-link" href="/collections">See all collections</Link></div>
          <WeaveCards types={featured} sarees={sarees} />
        </section>

        {arrivals.length ? (
          <section className="sv-section">
            <div className="sv-heading"><h2>New arrivals</h2><Link className="sv-link" href="/new-arrivals">See all</Link></div>
            <div className="sv-grid">{arrivals.map((saree) => <ProductCard key={saree.code} saree={saree} />)}</div>
          </section>
        ) : null}

        <section className="sv-reels">
          <h2>Sarees in Motion</h2>
          <p className="sv-tagline">See how each saree falls and shines before you choose it</p>
          <div className="sv-reels-row">
            {reels.map((reel) => {
              const saree = (sarees || []).find((item) => item.code === reel.code);
              return (
                <article key={reel.id}>
                  <Reel id={reel.id} poster={reel.poster} title={reel.title} />
                  <h3>{reel.title}</h3>
                  <p>{reel.text}</p>
                  {saree ? <p className="sv-reel-price">{money(saree.price)} <small>+ 5% GST</small></p> : null}
                  <div className="sv-row">
                    {saree
                      ? <Link className="sv-btn" href={`/product/${encodeURIComponent(saree.code)}`}>See this saree</Link>
                      : <Link className="sv-btn sv-btn-quiet" href={`/contact?about=${encodeURIComponent(reel.title)}`}>Ask about this saree</Link>}
                    <a className="sv-link" href={`https://www.instagram.com/p/${reel.id}/`} target="_blank" rel="noopener noreferrer">View on Instagram</a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <Showcase />

        <section className="sv-story">
          <StoryVideo src={media.storyVideo} poster={media.storyPoster} />
          <div className="sv-story-copy">
            <h2>Every saree is checked before you see it</h2>
            <p>A handloom saree can take days of patient work at the loom. We want it to reach you exactly as its weaver meant it to, so we take care at every step.</p>
            <dl>
              <div><dt>Approved sellers</dt><dd>We check each seller&apos;s identity, address and sarees before they can sell here.</dd></div>
              <div><dt>Every listing reviewed</dt><dd>We look at the photos and details of each saree before it goes on the site.</dd></div>
              <div><dt>Honest labels</dt><dd>Each seller must say whether a saree is handloom or premium fancy, so you know what you are buying.</dd></div>
              <div><dt>Safe payment, tracked delivery</dt><dd>Pay securely through Razorpay. We email you the tracking number when your saree is on its way.</dd></div>
              <div><dt>24 hours to check it at home</dt><dd>If something is wrong when your saree arrives, ask for a return within a day. Approved refunds are paid within 7 days.</dd></div>
            </dl>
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
