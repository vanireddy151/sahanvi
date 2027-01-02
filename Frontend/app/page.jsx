import Link from "next/link";
import Header from "./components/Header";
import Footer from "./components/Footer";
import HeroSlider from "./components/HeroSlider";
import ReelSlider from "./components/ReelSlider";
import Showcase from "./components/Showcase";
import StoryVideo from "./components/StoryVideo";
import Fabrics from "./components/Fabrics";
import FlowerScatter from "./components/FlowerScatter";
import ProductCard from "./components/ProductCard";
import { TryOnBand } from "./components/TryOnLink";
import WeaveCards from "./components/WeaveCards";
import ClientDiariesSlider from "./components/ClientDiariesSlider";
import { diaries } from "./data/diaries";
import { allMenuItems } from "./data/navigation";
import { media } from "./data/media";
import { reels } from "./data/reels";
import { apiUrl } from "./lib/api";
import { fetchSarees } from "./lib/shop";


const featured = ["Kanjivaram Silks", "Pochampally", "Banaras Silks", "Gadwal Pattu", "Paithani Silk", "Ikkat", "Organza", "Uppada Silk", "Mysore Silk", "Patola Silk", "Chanderi Silk", "Tussar", "Kalamkari", "Jamdani Silk", "Linen Silk", "Kota Silk"];

// `focus` keeps the face and saree in view when the photo is cropped.
// The first two always open the banner, in this order; the rest are shuffled.
// `title` and `text` give a photo its own words.
const banner = [
  { src: media.welcomeImage, alt: "The Sahanvi by Swapnavani sign decorated with marigold garlands and baskets of flowers", focus: "50% 30%" },
  { src: "/assets/showcase/purple-gold-checks.jpg", alt: "A woman in a purple silk saree with gold checks and a pink edge, holding a lotus, beside the words Tradition Reimagined", focus: "8% 12%" },
  {
    src: "/assets/traditional-handloom.jpg",
    alt: "A traditional wooden handloom strung with bright orange silk threads, with daylight from a window behind it",
    focus: "50% 62%",
    credit: { text: "Photo: Selvaganesh17, CC BY-SA 3.0", href: "https://commons.wikimedia.org/wiki/File:Silk_Handloom_Salem_TN_-_5.jpg" }
  },
  { src: media.homeSliderImage, alt: "A woman in an indigo Banaras silk saree with a magenta edge, beside a painted cartwheel", focus: "50% 38%" },
  { src: media.bannerPerson2, alt: "A woman in a silver and gold silk saree with a navy border", focus: "60% 33%" },
  { src: "/assets/banner-pink-floral.jpg", alt: "A woman in a bright pink saree with woven flowers and a gold necklace, showing the drape", focus: "50% 35%", title: "Woven Today, Treasured Forever", text: "Sarees to wear with pride and pass on with love." },
  { src: "/assets/banner-yellow-silk.jpg", alt: "A woman in a bright yellow silk saree with a wide brown and gold border and a purple blouse", focus: "50% 3%", title: "Every Drape with Sahanvi", text: "Tells a story of grace, colour and craft." }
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
          title="Grace, Woven by Hand"
          text="Kanjivaram, Gadwal, Pochampally and premium fancy sarees, chosen by Sahanvi."
          href="/collections"
          action="Explore collection"
        />

        <section className="sv-section sv-weaver">
          <div className="sv-heading"><div><h2>Our Weaver Collections</h2><p className="sv-tagline">Welcome to the world of elegance and craftsmanship</p></div><Link className="sv-link" href="/collections">See all collections</Link></div>
          <WeaveCards types={allMenuItems.filter((type) => featured.includes(type) || sarees?.some((saree) => saree.type === type))} sarees={sarees} moving />
        </section>

        <Fabrics />

        {arrivals.length ? (
          <section className="sv-section">
            <div className="sv-heading"><h2>New arrivals</h2><Link className="sv-link" href="/new-arrivals">See all</Link></div>
            <div className="sv-grid">{arrivals.map((saree) => <ProductCard key={saree.code} saree={saree} />)}</div>
          </section>
        ) : null}

        <section className="sv-reels">
          <h2>Sarees in Motion</h2>
          <p className="sv-tagline">See how each saree falls and shines before you choose it</p>
          <ReelSlider reels={reels.map((reel) => ({ ...reel, price: (sarees || []).find((saree) => saree.code === reel.code)?.price || 0 }))} />
        </section>

        <Showcase />

        <TryOnBand />

        <section className="sv-story">
          <FlowerScatter />
          <StoryVideo src={media.storyVideo} poster={media.storyPoster} />
          <div className="sv-story-copy">
            <h2>Woven with Trust from Sahanvi</h2>
            <p className="sv-story-lead">Every saree is checked before you see it</p>
            <dl>
              <div><dt>Trusted sellers</dt><dd>Every seller and saree is checked by us.</dd></div>
              <div><dt>Honest labels</dt><dd>Handloom or premium fancy, always stated.</dd></div>
              <div><dt>Safe and tracked</dt><dd>Secure Razorpay payment, tracking by email.</dd></div>
              <div><dt>Fair returns</dt><dd>Record your parcel opening. Ask within 24 hours.</dd></div>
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
