import Header from "../components/Header";
import Footer from "../components/Footer";
import WeaveCards from "../components/WeaveCards";
import { menus } from "../data/navigation";
import { fetchSarees } from "../lib/shop";

export const revalidate = 60;
export const metadata = { title: "Our Weaver Collections | Sahanvi Handloom Sarees" };

const groups = { ...menus, "From the archive": ["Sahanvi Vintage"] };

export default async function CollectionsPage() {
  const sarees = await fetchSarees();
  // Groups with nothing in stock are left out.
  const shown = Object.entries(groups).filter(([, types]) => sarees?.some((saree) => types.includes(saree.type)));
  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title"><h1>Our Weaver Collections</h1><p className="sv-tagline">Welcome to the world of elegance and craftsmanship</p></div>
        {shown.length ? shown.map(([group, types]) => (
          <section className="sv-section sv-section-tight" key={group}>
            <div className="sv-heading"><h2>{group}</h2></div>
            <WeaveCards types={types} sarees={sarees} />
          </section>
        )) : <section className="sv-section sv-section-tight"><WeaveCards types={Object.values(groups).flat()} sarees={sarees} /></section>}
      </main>
      <Footer />
    </div>
  );
}
