import { ReelToCartFeed } from "@/components/reel-to-cart-feed";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCatalogProducts } from "@/lib/catalog-data";

export const metadata = {
  title: "Reel-to-Cart",
  description: "Browse the Coastal collection in a vertical, buy-as-you-go charm feed.",
};

export default async function ReelsPage() {
  const products = await getCatalogProducts();
  return (
    <>
      <SiteHeader />
      <main className="reels-page section-wrap">
        <header className="studio-page-heading">
          <p className="eyebrow">Scroll, smile, shop</p>
          <h1>Little things, on repeat.</h1>
          <p>Original Coastal artwork previews for now—shop any charm straight from the feed.</p>
        </header>
        {products.length
          ? <ReelToCartFeed products={products} />
          : <p className="studio-empty">The charm feed is waiting for the collection.</p>}
      </main>
      <SiteFooter />
    </>
  );
}
