import Header from "../components/Header";
import Footer from "../components/Footer";
import CollectionBanner from "../components/CollectionBanner";
import CollectionShop from "../components/CollectionShop";
import { fetchSarees } from "../lib/shop";

export const revalidate = 60;
export const metadata = { title: "New arrivals | Sahanvi Handloom Sarees" };

export default async function NewArrivalsPage() {
  return (
    <div className="sv-page">
      <Header />
      <main>
        <CollectionBanner title="New arrivals" text="The newest handloom and premium fancy sarees at Sahanvi." />
        <CollectionShop initial={await fetchSarees()} newOnly />
      </main>
      <Footer />
    </div>
  );
}
