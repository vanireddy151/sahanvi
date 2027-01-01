import Link from "next/link";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Weave from "../components/Weave";
import { menus } from "../data/navigation";
import { typePath } from "../lib/shop";

export const metadata = { title: "All weaves | Sahanvi Handloom Sarees" };

export default function CollectionsPage() {
  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title"><h1>All weaves</h1></div>
        {Object.entries({ ...menus, "From the archive": ["Sahanvi Vintage"] }).map(([group, types]) => (
          <section className="sv-section sv-section-tight" key={group}>
            <div className="sv-heading"><h2>{group}</h2></div>
            <div className="sv-weaves">{types.map((type) => <Link key={type} href={typePath(type)} className="sv-weave-tile"><Weave type={type} /><span>{type}</span></Link>)}</div>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
