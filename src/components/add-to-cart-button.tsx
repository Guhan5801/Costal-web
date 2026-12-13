"use client";

import { useState } from "react";

export function AddToCartButton({ productSlug, available }: { productSlug: string; available: boolean }) {
  const [isPending, setIsPending] = useState(false);
  const [message, setMessage] = useState("");
  const [added, setAdded] = useState(false);

  async function addToCart() {
    setIsPending(true);
    setMessage("");
    setAdded(false);
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productSlug, quantity: 1 }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(result.error === "database_not_configured"
          ? "The cart is getting ready. Please try again later."
          : result.error === "product_unavailable"
            ? "This charm is out of stock right now."
            : "We couldn't add that charm right now. Please try again.");
        return;
      }
      setAdded(true);
      window.dispatchEvent(new Event("coastal-cart-updated"));
    } catch {
      setMessage("We couldn't reach your bag. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="add-to-cart-wrap">
      <button className="button button-primary add-to-cart-button" type="button" onClick={() => void addToCart()} disabled={isPending || !available}>
        {!available ? "Out of stock" : isPending ? "Adding your charm..." : added ? "Added to your bag" : "Add to bag"}
        <span aria-hidden="true">{added ? "♡" : "↗"}</span>
      </button>
      {added && <a className="view-bag-link" href="/cart">View your bag</a>}
      {message && <p className="cart-feedback" role="status">{message}</p>}
    </div>
  );
}
