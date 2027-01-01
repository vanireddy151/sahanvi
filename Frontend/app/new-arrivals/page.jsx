import Header from "../components/Header";
import Footer from "../components/Footer";
import CollectionShop from "../components/CollectionShop";
import { fetchSarees } from "../lib/shop";

export const revalidate = 60;
export const metadata = { title: "New arrivals | Sahanvi Handloom Sarees" };

export default async function NewArrivalsPage() {
  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title"><h1>New arrivals</h1></div>
        <CollectionShop initial={await fetchSarees()} newOnly />
      </main>
      <Footer />
    </div>
  );
}
