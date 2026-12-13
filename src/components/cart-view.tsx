"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/catalog";

type CartItem = {
  id: string;
  slug: string;
  name: string;
  image: string;
  quantity: number;
  unitPricePaise: number;
  variant: string | null;
  available: boolean;
  unavailableReason: "OUT_OF_STOCK" | "NO_LONGER_AVAILABLE" | null;
};

const itemErrorMessages: Record<string, string> = {
  database_not_configured: "Your bag is ready, but the store database isn't connected yet.",
  product_unavailable: "That charm is out of stock. Remove it or reduce its quantity before continuing.",
};

export function CartView() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyItem, setBusyItem] = useState("");

  const fetchCart = useCallback(async () => {
    const response = await fetch("/api/cart", { cache: "no-store" });
    const result = await response.json() as { items?: CartItem[]; error?: string };
    if (!response.ok) {
      throw new Error(itemErrorMessages[result.error ?? ""] ?? "We couldn't load your bag. Please refresh and try again.");
    }
    return result.items ?? [];
  }, []);

  const loadCart = useCallback(async () => {
    try {
      setItems(await fetchCart());
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "We couldn't reach your bag. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, [fetchCart]);

  useEffect(() => {
    let active = true;
    void fetchCart()
      .then((cartItems) => {
        if (active) setItems(cartItems);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "We couldn't reach your bag. Check your connection and try again.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [fetchCart]);

  const subtotal = useMemo(
    () => items.reduce((total, item) => total + item.unitPricePaise * item.quantity, 0),
    [items],
  );
  const hasUnavailableItems = items.some((item) => !item.available);

  async function updateItem(item: CartItem, quantity: number) {
    setBusyItem(item.id);
    setError("");
    try {
      const response = quantity === 0
        ? await fetch(`/api/cart/${item.id}`, { method: "DELETE" })
        : await fetch(`/api/cart/${item.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ quantity }),
          });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(itemErrorMessages[result.error ?? ""] ?? "We couldn't update that charm. Please try again.");
        return;
      }
      await loadCart();
    } catch {
      setError("We couldn't reach your bag. Check your connection and try again.");
    } finally {
      setBusyItem("");
    }
  }

  if (isLoading) {
    return <div className="cart-loading" role="status">Gathering your little favourites...</div>;
  }

  return (
    <div className={`cart-layout${items.length === 0 ? " cart-layout-empty" : ""}`}>
      <section className="cart-items-panel" aria-label="Items in your bag">
        {error && <p className="cart-page-error" role="alert">{error}</p>}
        {items.length ? items.map((item) => (
          <article className="cart-line" key={item.id}>
            <Link href={item.slug === "build-a-charm" ? "/build-a-charm" : `/products/${item.slug}`} className="cart-line-image">
              <Image src={item.image} alt="" fill sizes="100px" />
            </Link>
            <div className="cart-line-main">
              <Link className="cart-line-name" href={item.slug === "build-a-charm" ? "/build-a-charm" : `/products/${item.slug}`}>{item.name}</Link>
              {item.variant && <p className="cart-line-variant">{item.variant}</p>}
              {!item.available && (
                <p className="cart-line-unavailable" role="status">
                  {item.unavailableReason === "OUT_OF_STOCK" ? "Out of stock" : "No longer available"} · remove this charm to continue
                </p>
              )}
              <p className="cart-line-price">{formatPrice(item.unitPricePaise)}</p>
              <div className="cart-quantity">
                <button type="button" aria-label={`Remove one ${item.name}`} disabled={busyItem === item.id} onClick={() => void updateItem(item, item.quantity - 1)}>−</button>
                <span aria-label={`${item.quantity} in bag`}>{item.quantity}</span>
                <button type="button" aria-label={`Add one ${item.name}`} disabled={busyItem === item.id || item.quantity >= 20 || !item.available} onClick={() => void updateItem(item, item.quantity + 1)}>+</button>
              </div>
            </div>
            <div className="cart-line-total">
              <strong>{formatPrice(item.unitPricePaise * item.quantity)}</strong>
              <button type="button" className="cart-remove" disabled={busyItem === item.id} onClick={() => void updateItem(item, 0)}>Remove</button>
            </div>
          </article>
        )) : (
          <div className="cart-empty">
            <span aria-hidden="true">♡</span>
            <h2>Your bag is taking a little breather.</h2>
            <p>Let’s find a tiny favourite to bring home.</p>
            <Link className="button button-primary" href="/shop">Browse the charms <span aria-hidden="true">↗</span></Link>
          </div>
        )}
      </section>
      {items.length > 0 && (
        <aside className="cart-summary">
          <p className="eyebrow">A little lovely parcel</p>
          <h2>Your summary</h2>
          <div className="summary-row"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
          <div className="summary-row"><span>Shipping</span><strong>At checkout</strong></div>
          <p className="summary-shipping-note">₹60 per Tamil Nadu address; ₹100 per other address.</p>
          <div className="summary-total"><span>Items subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
          {hasUnavailableItems
            ? <p className="cart-checkout-unavailable" role="alert">Remove out-of-stock charms to continue to checkout.</p>
            : <Link className="button button-primary cart-checkout" href="/checkout">Continue to checkout <span aria-hidden="true">↗</span></Link>}
          <p className="prepaid-note"><span aria-hidden="true">♡</span> Prepaid only · No cash on delivery</p>
          <p className="dispatch-note">Dispatch in 5-6 days</p>
        </aside>
      )}
    </div>
  );
}
