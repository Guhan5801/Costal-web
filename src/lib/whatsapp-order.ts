import { formatPrice } from "@/lib/catalog";
import { getPublicSiteOrigin } from "@/lib/site-url";

export type WhatsAppOrderItem = {
  name: string;
  quantity: number;
  unitPricePaise: number;
  imageUrl?: string | null;
};

export function normalizeWhatsAppNumber(value: string | undefined) {
  const number = value?.replace(/\D/g, "");
  return number && /^[1-9]\d{7,14}$/.test(number) ? number : null;
}

export function buildWhatsAppOrderUrl(
  number: string,
  orderNumber: string,
  subtotalPaise: number,
  shippingPaise: number,
  totalPaise: number,
  items: WhatsAppOrderItem[],
) {
  const siteOrigin = getPublicSiteOrigin();
  const imageUrl = (value: string | null | undefined) => {
    if (!value) return null;
    try {
      const url = new URL(value, siteOrigin);
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
    } catch (error) {
      if (error instanceof TypeError) return null;
      throw error;
    }
  };
  const lines = [
    `Hello Coastal! I would like to place order ${orderNumber}.`,
    "",
    "Items:",
    ...items.flatMap((item) => {
      const photoUrl = imageUrl(item.imageUrl);
      return [
        `- ${item.name} x${item.quantity} - ${formatPrice(item.unitPricePaise * item.quantity)}`,
        ...(photoUrl ? [`  Photo: ${photoUrl}`] : []),
      ];
    }),
    `Subtotal: ${formatPrice(subtotalPaise)}`,
    `Shipping: ${formatPrice(shippingPaise)}`,
    `Total: ${formatPrice(totalPaise)}`,
    "",
    "Please share your QR/UPI payment details. I understand the order is confirmed after payment is verified.",
  ];
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}`;
}
