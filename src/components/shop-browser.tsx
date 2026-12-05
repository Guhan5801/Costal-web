"use client";

import { useMemo, useState } from "react";
import { ProductCard } from "@/components/product-card";
import type { Category, Product } from "@/lib/catalog";

export function ShopBrowser({
  products,
  categories,
  initialCategory = "all",
}: {
  products: Product[];
  categories: Category[];
  initialCategory?: string;
}) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [sort, setSort] = useState("featured");

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = products.filter((product) => {
      const matchesCategory = activeCategory === "all" || product.categorySlug === activeCategory;
      const matchesQuery = !normalizedQuery
        || `${product.name} ${product.categoryName} ${product.description}`.toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });

    if (sort === "price-low") return filtered.sort((a, b) => a.pricePaise - b.pricePaise);
    if (sort === "price-high") return filtered.sort((a, b) => b.pricePaise - a.pricePaise);
    return filtered;
  }, [activeCategory, products, query, sort]);

  return (
    <>
      <div className="shop-controls">
        <label className="search-field">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <span className="sr-only">Search charms</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search charms..."
          />
          {query && (
            <button type="button" className="clear-search" onClick={() => setQuery("")}>
              Clear<span className="sr-only"> search</span>
            </button>
          )}
        </label>
        <label className="sort-field">
          <span>Sort by</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="featured">Featured</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
          </select>
        </label>
      </div>
      <div className="category-pills" role="group" aria-label="Filter products by category">
        <button
          type="button"
          className={`category-pill ${activeCategory === "all" ? "is-active" : ""}`}
          aria-pressed={activeCategory === "all"}
          onClick={() => setActiveCategory("all")}
        >
          All the charms
        </button>
        {categories.map((category) => (
          <button
            key={category.slug}
            type="button"
            className={`category-pill ${activeCategory === category.slug ? "is-active" : ""}`}
            aria-pressed={activeCategory === category.slug}
            onClick={() => setActiveCategory(category.slug)}
          >
            {category.name}
          </button>
        ))}
      </div>
      <p className="results-count" aria-live="polite">
        {visibleProducts.length} {visibleProducts.length === 1 ? "little favourite" : "little favourites"}
      </p>
      {visibleProducts.length > 0 ? (
        <div className="product-grid shop-product-grid">
          {visibleProducts.map((product, index) => (
            <ProductCard key={product.slug} product={product} index={index} priority={index === 0} />
          ))}
        </div>
      ) : (
        <div className="empty-results">
          <span aria-hidden="true">♡</span>
          <h2>No charms found just yet.</h2>
          <p>Try another search or choose a different mood.</p>
          <button
            type="button"
            className="button button-outline"
            onClick={() => { setQuery(""); setActiveCategory("all"); }}
          >
            Show all charms
          </button>
        </div>
      )}
    </>
  );
}
