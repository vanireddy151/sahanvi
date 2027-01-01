import Header from "../components/Header";
import Footer from "../components/Footer";
import CollectionShop from "../components/CollectionShop";
import { fetchSarees } from "../lib/shop";

export const metadata = { title: "Search | Sahanvi Handloom Sarees" };

const one = (value) => (typeof value === "string" ? value : "");

export default async function SearchPage({ searchParams }) {
  const params = await searchParams;
  const [q, price, occasion] = [one(params.q).trim(), one(params.price), one(params.occasion)];
  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title">
          <h1>{q ? `Results for “${q}”` : "All sarees"}</h1>
          <form className="sv-searchform" action="/search">
            <input name="q" type="search" defaultValue={q} placeholder="Weave, colour, seller or saree code" aria-label="Search sarees" />
            <button className="sv-btn" type="submit">Search</button>
          </form>
        </div>
        <CollectionShop key={`${q}|${price}|${occasion}`} initial={await fetchSarees()} query={q} price={price} occasion={occasion} />
      </main>
      <Footer />
    </div>
  );
}
