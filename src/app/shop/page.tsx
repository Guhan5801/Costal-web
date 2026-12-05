import { ShopBrowser } from "@/components/shop-browser";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { categories } from "@/lib/catalog";
import { getCatalogProducts } from "@/lib/catalog-data";

export const metadata = {
  title: "Shop phone charms",
  description: "Find your new favourite phone charm. Shop playful picks from Coastal.",
};

type ShopPageProps = {
  searchParams: Promise<{ category?: string }>;
};

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const [{ category }, products] = await Promise.all([searchParams, getCatalogProducts()]);
  const initialCategory = categories.some((item) => item.slug === category) ? category : "all";

  return (
    <>
      <SiteHeader />
      <main className="shop-page">
        <section className="shop-intro">
          <p className="eyebrow">A little something for everyone</p>
          <h1>Find your charm.</h1>
          <p>Pick a mood, find a favourite, make it yours.</p>
        </section>
        <div className="section-wrap">
          <ShopBrowser products={products} categories={categories} initialCategory={initialCategory} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
