import Header from "../components/Header";
import Footer from "../components/Footer";
import TrialRoom from "../components/TrialRoom";
import { fetchSarees } from "../lib/shop";

export const revalidate = 60;
export const metadata = { title: "Digital Trial Room | Sahanvi Handloom Sarees", description: "Choose sarees, take your photo and see them on you." };

export default async function TrialRoomPage() {
  return (
    <div className="sv-page">
      <Header />
      <main>
        <div className="sv-title"><h1>Digital Trial Room</h1><p className="sv-tagline">Choose your sarees, take your photo and see how they look on you</p></div>
        <TrialRoom sarees={await fetchSarees()} />
      </main>
      <Footer />
    </div>
  );
}
