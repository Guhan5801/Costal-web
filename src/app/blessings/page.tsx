import { ProductCard } from "@/components/product-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCatalogProducts } from "@/lib/catalog-data";

export const metadata = {
  title: "Blessing Corner",
  description: "Explore Coastal’s calm and respectful devotional phone charm collection.",
};

export default async function BlessingsPage() {
  const products = (await getCatalogProducts()).filter((product) => product.categorySlug === "devotional");
  return (
    <>
      <SiteHeader />
      <main className="blessings-page section-wrap">
        <header className="blessings-heading">
          <span className="blessings-symbol" aria-hidden="true">ॐ</span>
          <p className="eyebrow">A quiet little reminder</p>
          <h1>Blessing Corner</h1>
          <p>Thoughtful devotional charms, chosen with care. A calm corner to carry close what brings you comfort.</p>
        </header>
        {products.length ? (
          <div className="product-grid">
            {products.map((product, index) => <ProductCard key={product.slug} product={product} index={index} />)}
          </div>
        ) : (
          <p className="studio-empty">Our devotional collection is being prepared with care.</p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
