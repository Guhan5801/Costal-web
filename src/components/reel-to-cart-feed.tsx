"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/lib/catalog";

export function ReelToCartFeed({ products }: { products: Product[] }) {
  const [status, setStatus] = useState("");
  const [addingSlug, setAddingSlug] = useState<string | null>(null);

  async function addToBag(product: Product) {
    setAddingSlug(product.slug);
    setStatus("");
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productSlug: product.slug }),
      });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        setStatus(result.error === "product_unavailable"
          ? `${product.name} is no longer available.`
          : "We couldn’t add that charm right now. Please try again.");
        return;
      }
      setStatus(`${product.name} is in your bag.`);
    } catch {
      setStatus("We couldn’t connect to your bag. Please try again.");
    } finally {
      setAddingSlug(null);
    }
  }

  return (
    <>
      <div className="reel-feed" aria-label="Coastal charm stories">
        {products.map((product, index) => (
          <article className={`reel-card reel-card-${index % 4}`} key={product.slug}>
            <span className="reel-tag">Coastal little story · {String(index + 1).padStart(2, "0")}</span>
            <div className="reel-art">
              <Image src={product.image} alt={`${product.name} phone charm artwork`} fill sizes="(max-width: 700px) 85vw, 360px" />
            </div>
            <div className="reel-caption">
              <div>
                <h2>{product.name}</h2>
                {product.availability === "OUT_OF_STOCK" && <p className="reel-stock-status">Out of stock</p>}
                <p>{product.description}</p>
              </div>
              <div className="reel-actions">
                <Link className="button button-light" href={`/products/${product.slug}`}>Details</Link>
                <button className="button button-primary" type="button" disabled={addingSlug === product.slug || product.availability === "OUT_OF_STOCK"} onClick={() => void addToBag(product)}>
                  {product.availability === "OUT_OF_STOCK" ? "Out of stock" : addingSlug === product.slug ? "Adding..." : "Buy this charm"}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="reel-status" role="status" aria-live="polite">{status}</p>
    </>
  );
}
