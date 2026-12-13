import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { formatPrice, products } from "@/lib/catalog";
import { getCatalogProducts } from "@/lib/catalog-data";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export default async function ProductPage({ params }: ProductPageProps) {
  const [{ slug }, catalogue] = await Promise.all([params, getCatalogProducts()]);
  const product = catalogue.find((item) => item.slug === slug);

  if (!product) notFound();

  return (
    <>
      <SiteHeader />
      <main className="product-page section-wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link><span aria-hidden="true">/</span>
          <Link href="/shop">Shop</Link><span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>
        <div className="product-detail">
          <div className={`product-detail-art art-${product.art}`}>
            <Image
              src={product.image}
              alt={product.imageAlt}
              fill
              sizes="(max-width: 760px) 100vw, 50vw"
              priority
            />
            <span className="art-tag">{product.availability === "OUT_OF_STOCK" ? "Out of stock" : product.badge}</span>
          </div>
          <div className="product-detail-copy">
            <p className="eyebrow">{product.categoryName}</p>
            <h1>{product.name}</h1>
            <p className="product-price">{formatPrice(product.pricePaise)}</p>
            <p className="product-description">{product.description}</p>
            <div className="dispatch-card">
              <span aria-hidden="true">♡</span>
              <div>
                <strong>Made for your everyday</strong>
                <p>Dispatch in 5-6 days · Prepaid orders only</p>
              </div>
            </div>
            <AddToCartButton productSlug={product.slug} available={product.availability === "AVAILABLE"} />
            <Link className="product-browse-link" href="/shop">Keep browsing the collection <span aria-hidden="true">→</span></Link>
            <p className="product-footnote">A small detail, a lot of personality.</p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
