import Image from "next/image";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { MotionEntrance } from "@/components/motion-entrance";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { categories } from "@/lib/catalog";
import { getCatalogProducts } from "@/lib/catalog-data";

export default async function Home() {
  const catalogue = await getCatalogProducts();
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero-shell">
          <MotionEntrance className="hero-copy">
            <p className="eyebrow">Little things, big joy</p>
            <h1>
              If you love it,
              <br />
              <span>buy it.</span>
            </h1>
            <p className="hero-description">
              Tiny charms for the things you take everywhere. Pick your
              favourite, make it yours, and let your phone have a little fun.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/shop">
                Shop all charms <span aria-hidden="true">↗</span>
              </Link>
              <span className="hero-note">Made with love in India ♡</span>
            </div>
          </MotionEntrance>
          <MotionEntrance className="hero-art" delay={0.12}>
            <div className="hero-art-wash" />
            <Image
              src="/images/hero-charms.svg"
              alt="Colourful phone charms and beads on a soft pink background"
              fill
              priority
              sizes="(max-width: 760px) 100vw, 52vw"
              className="hero-image"
            />
            <div className="hero-sticker" aria-hidden="true">
              <span>your<br />new<br />favourite</span>
              <span className="sticker-heart">♡</span>
            </div>
            <div className="floating-note">
              <span className="floating-note-icon" aria-hidden="true">✿</span>
              <span>your phone,<br />but cuter</span>
            </div>
          </MotionEntrance>
        </section>

        <section className="dispatch-strip" aria-label="Shipping information">
          <span>Dispatch in 5-6 days</span>
          <span aria-hidden="true">✳</span>
          <span>Prepaid orders only</span>
          <span aria-hidden="true">✳</span>
          <span>Thoughtful little details</span>
        </section>

        <section className="section-wrap category-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Find your kind of cute</p>
              <h2>Shop by mood</h2>
            </div>
            <Link href="/shop" className="text-link">See everything <span aria-hidden="true">→</span></Link>
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <Link
                className={`category-card category-${category.theme}`}
                href={`/shop?category=${category.slug}`}
                key={category.slug}
              >
                <span className="category-symbol" aria-hidden="true">{category.symbol}</span>
                <span className="category-name">{category.name}</span>
                <span className="category-arrow" aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="featured-section">
          <div className="section-wrap">
            <div className="section-heading">
              <div>
                <p className="eyebrow">A few little favourites</p>
                <h2>Made to make you smile</h2>
              </div>
              <Link href="/shop" className="text-link">Shop the collection <span aria-hidden="true">→</span></Link>
            </div>
            <div className="product-grid">
              {catalogue.slice(0, 4).map((product, index) => (
                <ProductCard key={product.slug} product={product} index={index} />
              ))}
            </div>
          </div>
        </section>

        <section className="blessing-teaser section-wrap">
          <div className="blessing-art" aria-hidden="true">
            <span>ॐ</span>
            <span className="blessing-sparkle">✧</span>
          </div>
          <div className="blessing-copy">
            <p className="eyebrow">A little moment of calm</p>
            <h2>Carry a little blessing.</h2>
            <p>
              Thoughtful devotional charms, chosen with care and made to bring
              a gentle reminder of what matters close to you.
            </p>
            <Link href="/shop?category=devotional" className="button button-outline">
              Explore the collection <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <span className="blessing-flower" aria-hidden="true">✿</span>
        </section>

        <section className="studio-links-section section-wrap">
          <div className="section-heading">
            <div><p className="eyebrow">A little more Coastal fun</p><h2>Play your way.</h2></div>
          </div>
          <div className="studio-link-grid">
            <Link href="/build-a-charm"><span aria-hidden="true">✿</span><strong>Build-a-Charm</strong><small>Pick every tiny detail.</small><b aria-hidden="true">↗</b></Link>
            <Link href="/dangle-studio"><span aria-hidden="true">↝</span><strong>Dangle Studio</strong><small>Give your charm a swing.</small><b aria-hidden="true">↗</b></Link>
            <Link href="/charm-match"><span aria-hidden="true">♡</span><strong>Charm Match</strong><small>Three questions to your match.</small><b aria-hidden="true">↗</b></Link>
            <Link href="/reels"><span aria-hidden="true">▷</span><strong>Reel-to-Cart</strong><small>Scroll a little, shop a little.</small><b aria-hidden="true">↗</b></Link>
          </div>
        </section>

        <section className="newsletter-band">
          <div className="newsletter-inner">
            <span className="newsletter-star" aria-hidden="true">✳</span>
            <div>
              <p className="eyebrow">Good things are on the way</p>
              <h2>Stay in the charm loop.</h2>
            </div>
            <p>New drops, happy little finds, and lots of love from Coastal.</p>
            <Link className="button button-light" href="/shop">Find your charm</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
