import { CharmMatchQuiz } from "@/components/charm-match-quiz";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCatalogProducts } from "@/lib/catalog-data";

export const metadata = {
  title: "Charm Match Quiz",
  description: "Answer three little questions and find a Coastal phone charm that feels like you.",
};

export default async function CharmMatchPage() {
  const products = await getCatalogProducts();
  return (
    <>
      <SiteHeader />
      <main className="quiz-page section-wrap">
        <header className="studio-page-heading">
          <p className="eyebrow">Three quick questions</p>
          <h1>Find your charm match.</h1>
          <p>Go with your first instinct. We’ll find a little favourite for you.</p>
        </header>
        {products.length
          ? <CharmMatchQuiz products={products} />
          : <p className="studio-empty">The quiz will be ready when the collection is connected.</p>}
      </main>
      <SiteFooter />
    </>
  );
}
