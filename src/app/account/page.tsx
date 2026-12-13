import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { ReturnRequestForm } from "@/components/return-request-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { formatPrice } from "@/lib/catalog";
import { getCustomer } from "@/lib/customer-auth";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import QRCode from "qrcode";
import { decryptGiftToken } from "@/lib/split-gift-token";
import { getPublicSiteOrigin } from "@/lib/site-url";
import { buildWhatsAppOrderUrl, normalizeWhatsAppNumber } from "@/lib/whatsapp-order";

export const metadata = { title: "Your Coastal account" };

type AccountPageProps = {
  searchParams: Promise<{ order?: string; payment?: string }>;
};

function snapshotName(snapshot: Prisma.JsonValue) {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) && "name" in snapshot) {
    const name = snapshot.name;
    if (typeof name === "string") return name;
  }
  return "Coastal charm";
}

function snapshotVariant(snapshot: Prisma.JsonValue) {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) && "variant" in snapshot) {
    const variant = snapshot.variant;
    if (typeof variant === "string") return variant;
  }
  return null;
}

function snapshotImage(snapshot: Prisma.JsonValue) {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) && "image" in snapshot) {
    const image = snapshot.image;
    if (typeof image === "string") return image;
  }
  return null;
}

const orderStatusLabel: Record<string, string> = {
  PENDING_PAYMENT: "Payment pending",
  CONFIRMED: "Confirmed",
  PROCESSING: "Being packed",
  DISPATCHED: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUND_REQUESTED: "Request received",
  REFUNDED: "Refunded",
};

export default async function AccountPage({ searchParams }: AccountPageProps) {
  if (!process.env.DATABASE_URL) {
    return (
      <>
        <SiteHeader />
        <main className="account-page section-wrap">
          <div className="account-setup-card">
            <p className="eyebrow">Your little corner</p>
            <h1>Accounts are getting ready.</h1>
            <p>Connect PostgreSQL to sign in and keep your Coastal orders together.</p>
            <Link href="/shop" className="button button-primary">Browse the collection <span aria-hidden="true">↗</span></Link>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const customer = await getCustomer();
  if (!customer || customer.role !== "CUSTOMER") redirect("/login?next=%2Faccount");
  const [{ order, payment }, orders] = await Promise.all([
    searchParams,
    prisma.order.findMany({
      where: { userId: customer.id },
      include: {
        items: { include: { product: true, splitGift: true }, orderBy: { id: "asc" } },
        payments: true,
        returnRequests: { orderBy: { requestedAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const requestedOrder = order ? orders.find((item) => item.orderNumber === order) : null;
  const requestedManualOrder = requestedOrder?.payments.some((item) => item.provider === "MANUAL_WHATSAPP") ?? false;
  const whatsappNumber = normalizeWhatsAppNumber(process.env.COASTAL_WHATSAPP_NUMBER);
  const giftCodes = new Map<string, { url: string; qrCode: string }>();
  const giftOrigin = getPublicSiteOrigin();
  for (const customerOrder of orders) {
    if (customerOrder.paymentStatus !== "CAPTURED") continue;
    for (const item of customerOrder.items) {
      if (!item.splitGift) continue;
      const token = decryptGiftToken(item.splitGift.tokenEncrypted);
      const url = `${giftOrigin}/gift/${token}`;
      const qrCode = await QRCode.toDataURL(url, { errorCorrectionLevel: "H", margin: 1, width: 180 });
      giftCodes.set(item.id, { url, qrCode });
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="account-page section-wrap">
        <div className="account-heading">
          <div><p className="eyebrow">Your Coastal corner</p><h1>Hi, {customer.name?.split(" ")[0] || "there"} ♡</h1><p>{customer.phone}</p></div>
          <LogoutButton />
        </div>
        <Link className="wholesale-account-link" href="/wholesale">
          <span><strong>Run a shop?</strong><small>Apply for Coastal wholesale access.</small></span>
          <span aria-hidden="true">↗</span>
        </Link>
        {requestedOrder && (
          <section className={`order-notice ${payment === "pending" ? "order-notice-pending" : ""}`} role="status">
            <span aria-hidden="true">{payment === "pending" ? "◷" : "♡"}</span>
            <div>
              <strong>{payment === "pending" ? "We’re confirming your payment." : requestedManualOrder && requestedOrder.status === "PENDING_PAYMENT" ? "Your order request is saved." : "Your order is in good hands."}</strong>
              <p>{payment === "pending"
                ? "Your bank or payment provider is finishing up. Refresh My orders in a moment before trying again."
                : requestedManualOrder && requestedOrder.status === "PENDING_PAYMENT"
                  ? `Order ${requestedOrder.orderNumber} is waiting for payment. Send the WhatsApp message in the order details below so we can share QR/UPI instructions.`
                  : `Order ${requestedOrder.orderNumber} has been received.`}</p>
            </div>
          </section>
        )}
        <section className="account-orders">
          <div className="account-section-heading">
            <div><p className="eyebrow">A little journey for your parcel</p><h2>My orders</h2></div>
            <Link className="text-link" href="/shop">Find another favourite <span aria-hidden="true">→</span></Link>
          </div>
          {orders.length ? (
            <div className="order-list">
              {orders.map((customerOrder) => {
                const manualPayment = customerOrder.payments.find((item) => item.provider === "MANUAL_WHATSAPP");
                const whatsappUrl = whatsappNumber
                  && manualPayment
                  && customerOrder.status === "PENDING_PAYMENT"
                  && customerOrder.paymentStatus === "CREATED"
                  ? buildWhatsAppOrderUrl(
                    whatsappNumber,
                    customerOrder.orderNumber,
                    customerOrder.subtotalPaise,
                    customerOrder.shippingPaise,
                    customerOrder.totalPaise,
                    customerOrder.items.map((item) => ({
                      id: item.id,
                      name: snapshotName(item.productSnapshot),
                      quantity: item.quantity,
                      unitPricePaise: item.unitPricePaise,
                      imageUrl: snapshotImage(item.productSnapshot),
                    })),
                  )
                  : null;
                return (
                <article className="order-card" key={customerOrder.id}>
                  <header className="order-card-header">
                    <div><span>Order</span><strong>{customerOrder.orderNumber}</strong></div>
                    <div><span>Placed</span><strong>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(customerOrder.createdAt)}</strong></div>
                    <span className={`order-status order-status-${customerOrder.status.toLowerCase().replaceAll("_", "-")}`}>{orderStatusLabel[customerOrder.status] ?? customerOrder.status}</span>
                  </header>
                  <div className="order-card-items">
                    {customerOrder.items.map((item) => {
                      const giftCode = giftCodes.get(item.id);
                      const variant = snapshotVariant(item.productSnapshot);
                      return (
                        <div className="order-product-wrap" key={item.id}>
                          <div className="order-product">
                            <div className="order-product-image">
                              <Image
                                src={typeof item.productSnapshot === "object" && item.productSnapshot && "image" in item.productSnapshot && typeof item.productSnapshot.image === "string" ? item.productSnapshot.image : "/images/charm-cute.svg"}
                                alt=""
                                fill
                                sizes="56px"
                              />
                            </div>
                            <div>
                              <strong>{item.product?.name ?? snapshotName(item.productSnapshot)}</strong>
                              <span>Qty {item.quantity}</span>
                              {variant && <span>{variant}</span>}
                            </div>
                            <strong>{formatPrice(item.unitPricePaise * item.quantity)}</strong>
                          </div>
                          {giftCode && (
                            <div className="order-gift-code">
                              <Image src={giftCode.qrCode} alt="Private Split-the-Pair gift link QR code" width={112} height={112} unoptimized />
                              <div>
                                <strong>Your private gift link</strong>
                                <p>Share this QR with your pair recipient. Delivery addresses stay private.</p>
                                <a className="text-link" href={giftCode.url} target="_blank" rel="noreferrer">Open gift page <span aria-hidden="true">↗</span></a>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <footer className="order-card-footer">
                    <span>Dispatch in {customerOrder.dispatchEstimate} · Shipping {formatPrice(customerOrder.shippingPaise)} · Prepaid only</span>
                    <strong>Total {formatPrice(customerOrder.totalPaise)}</strong>
                  </footer>
                  {whatsappUrl && (
                    <div className="order-payment-followup">
                      <p>Payment is still pending. Send this order to Coastal on WhatsApp to receive QR/UPI details.</p>
                      <a className="button button-outline" href={whatsappUrl} target="_blank" rel="noreferrer">Message Coastal on WhatsApp <span aria-hidden="true">↗</span></a>
                    </div>
                  )}
                  {customerOrder.returnRequests.length ? (
                    <section className="return-request-status">
                      <div>
                        <p className="eyebrow">Return / refund request</p>
                        <strong>{customerOrder.returnRequests[0].status === "SUBMITTED"
                          ? "With our team for review"
                          : customerOrder.returnRequests[0].status === "APPROVED" ? "Request approved" : "Request not approved"}</strong>
                        <p>{customerOrder.returnRequests[0].reason}</p>
                      </div>
                    </section>
                  ) : customerOrder.paymentStatus === "CAPTURED"
                    && !["CANCELLED", "REFUNDED"].includes(customerOrder.status) ? (
                      <ReturnRequestForm orderId={customerOrder.id} orderNumber={customerOrder.orderNumber} />
                    ) : null}
                </article>
                );
              })}
            </div>
          ) : (
            <div className="orders-empty">
              <span aria-hidden="true">♡</span>
              <h3>No orders just yet.</h3>
              <p>Your next little favourite is waiting to be found.</p>
              <Link className="button button-primary" href="/shop">Explore Coastal <span aria-hidden="true">↗</span></Link>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
