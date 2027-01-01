import { notFound } from "next/navigation";
import { cache } from "react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import ProductDetail from "../../components/ProductDetail";
import { apiUrl } from "../../lib/api";

// undefined: the API could not be reached. null: there is no such saree.
const getSaree = cache(async (code) => {
  try {
    const response = await fetch(apiUrl(`/api/sarees/code/${encodeURIComponent(code)}`), { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (response.status === 404) return null;
    return response.ok ? await response.json() : undefined;
  } catch {
    return undefined;
  }
});

export async function generateMetadata({ params }) {
  const saree = await getSaree(decodeURIComponent((await params).code));
  if (!saree) return { title: "Saree | Sahanvi Handloom Sarees" };
  return {
    title: `${saree.name} | Sahanvi Handloom Sarees`,
    description: saree.description || `${saree.type} saree from Sahanvi`,
    openGraph: { images: [saree.imageUrl] }
  };
}

export default async function ProductPage({ params }) {
  const code = decodeURIComponent((await params).code);
  const saree = await getSaree(code);
  if (saree === null) notFound();
  return (
    <div className="sv-page">
      <Header />
      <main><ProductDetail code={code} initial={saree || null} /></main>
      <Footer />
    </div>
  );
}
