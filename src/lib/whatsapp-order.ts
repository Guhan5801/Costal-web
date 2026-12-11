import { formatPrice } from "@/lib/catalog";

export type WhatsAppOrderItem = {
  id: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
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
  const lines = [
    `Hello Coastal! I would like to place order ${orderNumber}.`,
    "",
    "Items:",
    ...items.map((item) => `- ${item.name} x${item.quantity} - ${formatPrice(item.unitPricePaise * item.quantity)}`),
    `Subtotal: ${formatPrice(subtotalPaise)}`,
    `Shipping: ${formatPrice(shippingPaise)}`,
    `Total: ${formatPrice(totalPaise)}`,
    "",
    "Please share your QR/UPI payment details. I understand the order is confirmed after payment is verified.",
  ];
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}`;
}
