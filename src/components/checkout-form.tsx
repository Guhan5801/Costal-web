"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatPrice } from "@/lib/catalog";
import { calculateShippingPaise } from "@/lib/shipping";

type OrderSummaryItem = {
  id: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
};

type CartItem = OrderSummaryItem & {
  slug: string;
  categorySlug: string;
  image: string;
  available: boolean;
};

type CartSummary = {
  items: CartItem[];
};

type CheckoutOrder = {
  orderNumber: string;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  items: OrderSummaryItem[];
  whatsappUrl: string;
};

const checkoutErrors: Record<string, string> = {
  cart_empty: "Your bag is empty. Add a charm before checking out.",
  cart_contains_unavailable_items: "One of the charms in your bag is no longer available. Please review your bag.",
  split_gift_requires_one_pair: "Split-the-Pair gifting is available for one pair charm at a time.",
  gift_links_not_configured: "Private gift links are being set up. Please come back soon.",
  whatsapp_not_configured: "Order requests are being set up. Please come back soon.",
  database_not_configured: "Checkout is being set up. Please come back soon.",
};

export function CheckoutForm({
  customerPhone,
  customerName,
  hasAccount,
}: {
  customerPhone: string;
  customerName: string;
  hasAccount: boolean;
}) {
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [orderRequest, setOrderRequest] = useState<CheckoutOrder | null>(null);
  const [whatsappOpened, setWhatsappOpened] = useState(false);
  const [checkoutKey] = useState(() => crypto.randomUUID());
  const [fullName, setFullName] = useState(customerName);
  const [phone, setPhone] = useState(customerPhone.replace("+91", ""));
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [splitPair, setSplitPair] = useState(false);
  const [secondName, setSecondName] = useState("");
  const [secondPhone, setSecondPhone] = useState("");
  const [secondLine1, setSecondLine1] = useState("");
  const [secondLine2, setSecondLine2] = useState("");
  const [secondCity, setSecondCity] = useState("");
  const [secondState, setSecondState] = useState("");
  const [secondPincode, setSecondPincode] = useState("");
  const [firstMessage, setFirstMessage] = useState("");
  const [secondMessage, setSecondMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/cart", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as CartSummary;
        if (!response.ok) throw new Error("We couldn't load your bag.");
        if (active) setCart(result);
      })
      .catch(() => { if (active) setMessage("We couldn't load your bag. Please try again."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const cartSubtotal = cart?.items.reduce((sum, item) => sum + item.unitPricePaise * item.quantity, 0) ?? 0;
  const subtotal = orderRequest?.subtotalPaise ?? cartSubtotal;
  const shippingStates = splitPair ? [state, secondState] : [state];
  const calculatedShippingPaise = shippingStates.every((destinationState) => destinationState.trim())
    ? shippingStates.reduce((total, destinationState) => total + calculateShippingPaise(destinationState), 0)
    : null;
  const shippingPaise = orderRequest?.shippingPaise ?? calculatedShippingPaise;
  const totalPaise = orderRequest?.totalPaise ?? (shippingPaise === null ? null : subtotal + shippingPaise);
  const summaryItems = orderRequest?.items ?? cart?.items ?? [];
  const pairItems = cart?.items.filter((item) => item.categorySlug === "pairs-and-bff") ?? [];
  const canSplitPair = pairItems.length === 1 && pairItems[0].quantity === 1;
  const hasUnavailableItems = cart?.items.some((item) => !item.available) ?? false;

  async function createOrderRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage("");
    const whatsappWindow = window.open("about:blank", "_blank");
    if (whatsappWindow) whatsappWindow.opener = null;
    try {
      const normalizedPhone = phone.replace(/[\s()-]/g, "").replace(/^0/, "");
      const response = await fetch("/api/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          checkoutKey,
          address: {
            fullName,
            phone: normalizedPhone.startsWith("+91") ? normalizedPhone : `+91${normalizedPhone}`,
            line1,
            line2,
            city,
            state,
            pincode,
          },
          ...(splitPair ? {
            splitGift: {
              secondRecipient: {
                fullName: secondName,
                phone: secondPhone.replace(/[\s()-]/g, "").replace(/^0/, "").replace(/^(?!\+?91)/, "+91"),
                line1: secondLine1,
                line2: secondLine2,
                city: secondCity,
                state: secondState,
                pincode: secondPincode,
              },
              firstMessage,
              secondMessage,
            },
          } : {}),
        }),
      });
      const result = await response.json() as Partial<CheckoutOrder> & { error?: string };
      if (
        !response.ok
        || !result.orderNumber
        || typeof result.subtotalPaise !== "number"
        || typeof result.shippingPaise !== "number"
        || typeof result.totalPaise !== "number"
        || !result.whatsappUrl
        || !Array.isArray(result.items)
      ) {
        whatsappWindow?.close();
        setMessage(checkoutErrors[result.error ?? ""] ?? "We couldn't save your order request. Please try again.");
        return;
      }
      setOrderRequest({
        orderNumber: result.orderNumber,
        subtotalPaise: result.subtotalPaise,
        shippingPaise: result.shippingPaise,
        totalPaise: result.totalPaise,
        items: result.items,
        whatsappUrl: result.whatsappUrl,
      });
      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.location.href = result.whatsappUrl;
        setWhatsappOpened(true);
      } else {
        setMessage("Your order is saved. WhatsApp couldn't open automatically, so use the button below to message us.");
      }
    } catch {
      whatsappWindow?.close();
      setMessage("We couldn't connect to checkout. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="checkout-layout">
      <form className="checkout-address-panel" onSubmit={(event) => void createOrderRequest(event)}>
        <p className="eyebrow">A parcel full of happy</p>
        <h2>{orderRequest ? "Your order request is ready." : "Where should we send it?"}</h2>
        {orderRequest ? (
          <div className="checkout-order-success" role="status">
            <p>{whatsappOpened ? "WhatsApp is open with your order details. Tap Send in WhatsApp to message us." : "Order saved. Use the button below to message us on WhatsApp."} Order <strong>{orderRequest.orderNumber}</strong> total: <strong>{formatPrice(orderRequest.totalPaise)}</strong>. We’ll reply with QR/UPI payment details.</p>
            <a className="button button-primary checkout-whatsapp-button" href={orderRequest.whatsappUrl} target="_blank" rel="noreferrer">
              {whatsappOpened ? "Open WhatsApp again" : "Send order on WhatsApp"} <span aria-hidden="true">↗</span>
            </a>
            <p>
              Your order stays unpaid until we verify your payment.
              {hasAccount && <> You can also find it in <Link href={`/account?order=${encodeURIComponent(orderRequest.orderNumber)}`}>My orders</Link>.</>}
            </p>
          </div>
        ) : isLoading ? (
          <p className="checkout-loading" role="status">Checking your bag...</p>
        ) : !cart?.items.length ? (
          <div className="checkout-empty">
            <p>Your bag is waiting for its first little favourite.</p>
            <Link className="text-link" href="/shop">Find a charm <span aria-hidden="true">→</span></Link>
          </div>
        ) : (
          <>
            {canSplitPair && (
              <label className="split-gift-toggle">
                <input type="checkbox" checked={splitPair} onChange={(event) => setSplitPair(event.target.checked)} />
                <span><strong>Split this pair between two people</strong><small>Send one charm to each recipient. Shipping is charged for both addresses.</small></span>
              </label>
            )}
            <div className="checkout-fields">
              <p className="checkout-address-label">{splitPair ? "First recipient" : "Delivery address"}</p>
              <label htmlFor="checkout-full-name">{splitPair ? "Recipient one’s name" : "Full name"}</label>
              <input id="checkout-full-name" autoComplete="name" minLength={2} maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} required />
              <label htmlFor="checkout-phone">Mobile number</label>
              <div className="checkout-phone"><span>+91</span><input id="checkout-phone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={12} value={phone} onChange={(event) => setPhone(event.target.value)} required /></div>
              <label htmlFor="checkout-address">Address line 1</label>
              <input id="checkout-address" autoComplete="address-line1" minLength={5} maxLength={160} value={line1} onChange={(event) => setLine1(event.target.value)} required />
              <label htmlFor="checkout-address-line-2">Apartment, landmark (optional)</label>
              <input id="checkout-address-line-2" autoComplete="address-line2" maxLength={160} value={line2} onChange={(event) => setLine2(event.target.value)} />
              <div className="checkout-field-row">
                <div><label htmlFor="checkout-city">City</label><input id="checkout-city" autoComplete="address-level2" minLength={2} maxLength={80} value={city} onChange={(event) => setCity(event.target.value)} required /></div>
                <div><label htmlFor="checkout-state">State</label><input id="checkout-state" autoComplete="address-level1" placeholder="e.g. Tamil Nadu" minLength={2} maxLength={80} value={state} onChange={(event) => setState(event.target.value)} required /></div>
              </div>
              <label htmlFor="checkout-pincode">PIN code</label>
              <input id="checkout-pincode" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{6}" maxLength={6} value={pincode} onChange={(event) => setPincode(event.target.value.replace(/\D/g, "").slice(0, 6))} required />
            </div>
            {splitPair && (
              <fieldset className="split-recipient-fields">
                <legend>Second recipient</legend>
                <label htmlFor="split-second-name">Recipient two’s name</label>
                <input id="split-second-name" autoComplete="off" minLength={2} maxLength={100} value={secondName} onChange={(event) => setSecondName(event.target.value)} required />
                <label htmlFor="split-second-phone">Mobile number</label>
                <div className="checkout-phone"><span>+91</span><input id="split-second-phone" type="tel" inputMode="tel" autoComplete="off" maxLength={12} value={secondPhone} onChange={(event) => setSecondPhone(event.target.value)} required /></div>
                <label htmlFor="split-second-address">Address line 1</label>
                <input id="split-second-address" autoComplete="off" minLength={5} maxLength={160} value={secondLine1} onChange={(event) => setSecondLine1(event.target.value)} required />
                <label htmlFor="split-second-address-line-2">Apartment, landmark (optional)</label>
                <input id="split-second-address-line-2" autoComplete="off" maxLength={160} value={secondLine2} onChange={(event) => setSecondLine2(event.target.value)} />
                <div className="checkout-field-row">
                  <div><label htmlFor="split-second-city">City</label><input id="split-second-city" autoComplete="off" minLength={2} maxLength={80} value={secondCity} onChange={(event) => setSecondCity(event.target.value)} required /></div>
                  <div><label htmlFor="split-second-state">State</label><input id="split-second-state" autoComplete="off" placeholder="e.g. Tamil Nadu" minLength={2} maxLength={80} value={secondState} onChange={(event) => setSecondState(event.target.value)} required /></div>
                </div>
                <label htmlFor="split-second-pincode">PIN code</label>
                <input id="split-second-pincode" inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" maxLength={6} value={secondPincode} onChange={(event) => setSecondPincode(event.target.value.replace(/\D/g, "").slice(0, 6))} required />
                <label htmlFor="split-first-message">A little note for recipient one (optional)</label>
                <textarea id="split-first-message" maxLength={240} value={firstMessage} onChange={(event) => setFirstMessage(event.target.value)} />
                <label htmlFor="split-second-message">A little note for recipient two (optional)</label>
                <textarea id="split-second-message" maxLength={240} value={secondMessage} onChange={(event) => setSecondMessage(event.target.value)} />
                <p className="split-gift-privacy">
                  {hasAccount
                    ? "Your private gift link appears in My orders after payment. It never shows delivery addresses."
                    : "After payment is verified, Coastal will share your private gift link. It never shows delivery addresses."}
                </p>
              </fieldset>
            )}
            <div className="prepaid-callout">
              <span aria-hidden="true">♡</span>
              <p><strong>Prepaid only</strong><br />Message us for QR/UPI payment details. Orders are confirmed after payment is verified; no cash on delivery.</p>
            </div>
            {hasUnavailableItems && (
              <p className="checkout-message" role="alert">
                A charm in your bag is out of stock. <Link href="/cart">Return to your bag</Link> and remove it before placing the order.
              </p>
            )}
            {message && <p className="checkout-message" role="alert">{message}</p>}
            <button className="button button-primary checkout-pay-button" type="submit" disabled={isLoading || isSubmitting || hasUnavailableItems}>
              {isSubmitting ? "Saving order & opening WhatsApp..." : "Checkout & open WhatsApp"}
              <span aria-hidden="true">↗</span>
            </button>
          </>
        )}
        </form>

        <aside className="checkout-summary">
          <p className="eyebrow">Just the lovely things</p>
          <h2>{orderRequest ? "Your order request" : "Your little parcel"}</h2>
          {isLoading ? <p className="checkout-loading">Loading your bag...</p> : summaryItems.map((item) => (
            <div className="checkout-summary-item" key={item.id}>
              <span className="checkout-summary-quantity">{item.quantity}</span>
              <span>{item.name}</span>
              <strong>{formatPrice(item.unitPricePaise * item.quantity)}</strong>
            </div>
          ))}
          <div className="summary-row"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
          <div className="summary-row"><span>Shipping</span><strong>{shippingPaise === null ? "Enter state" : formatPrice(shippingPaise)}</strong></div>
          <p className="summary-shipping-note">{splitPair ? "₹60 per Tamil Nadu address; ₹100 per other address." : "₹60 for Tamil Nadu; ₹100 for other states."}</p>
          <div className="summary-total"><span>{totalPaise === null ? "Subtotal" : "Total"}</span><strong>{totalPaise === null ? formatPrice(subtotal) : formatPrice(totalPaise)}</strong></div>
          <p className="dispatch-note">Dispatch in 5-6 days</p>
        </aside>
    </div>
  );
}
