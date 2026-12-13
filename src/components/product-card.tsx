import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";

export function ProductCard({
  product,
  index = 0,
  priority = false,
}: {
  product: Product;
  index?: number;
  priority?: boolean;
}) {
  return (
    <article className="product-card" style={{ animationDelay: `${index * 70}ms` }}>
      <Link href={`/products/${product.slug}`} className={`product-card-image art-${product.art}`}>
        <Image
          src={product.image}
          alt={product.imageAlt}
          fill
          priority={priority}
          sizes="(max-width: 560px) 50vw, (max-width: 900px) 33vw, 25vw"
        />
        <span className="product-badge">{product.availability === "OUT_OF_STOCK" ? "Out of stock" : product.badge}</span>
        <span className="product-view" aria-hidden="true">↗</span>
      </Link>
      <div className="product-card-info">
        <div>
          <p className="product-category">{product.categoryName}</p>
          <Link href={`/products/${product.slug}`} className="product-name">{product.name}</Link>
        </div>
        <span className="product-card-price">{formatPrice(product.pricePaise)}</span>
      </div>
    </article>
  );
}
