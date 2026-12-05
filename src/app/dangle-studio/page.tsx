import { DangleStudio } from "@/components/dangle-studio";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCatalogProducts } from "@/lib/catalog-data";

export const metadata = {
  title: "Dangle Studio",
  description: "Pick a phone colour, attach a Coastal charm, and give it a little swing.",
};

export default async function DangleStudioPage() {
  const products = await getCatalogProducts();
  return (
    <>
      <SiteHeader />
      <main className="studio-page section-wrap">
        <header className="studio-page-heading">
          <p className="eyebrow">Your charm, your vibe</p>
          <h1>Dangle Studio</h1>
          <p>Choose your phone colour, attach a charm, and give it a gentle swing.</p>
        </header>
        {products.length
          ? <DangleStudio products={products} />
          : <p className="studio-empty">Our charm preview is taking a tiny break. Visit the shop to explore what’s here.</p>}
      </main>
      <SiteFooter />
    </>
  );
}
