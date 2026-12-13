import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { redirect } from "next/navigation";
import { AdminNavigation } from "@/components/admin-navigation";
import { logoutAdmin, markManualPaymentReceived } from "@/app/admin/actions";
import { isAdminSession } from "@/lib/admin-auth";
import { formatPrice } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { decryptGiftToken } from "@/lib/split-gift-token";
import { getPublicSiteOrigin } from "@/lib/site-url";
import type { Prisma } from "@prisma/client";

export const metadata = { title: "Orders" };

function addressLines(value: Prisma.JsonValue) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const fields = ["fullName", "phone", "line1", "line2", "city", "state", "pincode"];
  return fields.flatMap((field) => {
    const item = field in value ? value[field] : null;
    return typeof item === "string" && item.trim() ? [item] : [];
  });
}

function snapshotName(snapshot: Prisma.JsonValue) {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) && "name" in snapshot) {
    const name = snapshot.name;
    if (typeof name === "string") return name;
  }
  return "Coastal charm";
}

function snapshotPhone(snapshot: Prisma.JsonValue) {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) && "phone" in snapshot) {
    const phone = snapshot.phone;
    if (typeof phone === "string") return phone;
  }
  return "Phone not provided";
}

export default async function AdminOrdersPage() {
  if (!(await isAdminSession())) redirect("/admin/login");
  const orders = process.env.DATABASE_URL
    ? await prisma.order.findMany({
        include: {
          items: { include: { splitGift: true }, orderBy: { id: "asc" } },
          payments: true,
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      })
    : [];
  const giftCodes = new Map<string, { url: string; qrCode: string }>();
  const giftOrigin = getPublicSiteOrigin();
  for (const order of orders) {
    if (order.paymentStatus !== "CAPTURED") continue;
    for (const item of order.items) {
      if (!item.splitGift) continue;
      const token = decryptGiftToken(item.splitGift.tokenEncrypted);
      const url = `${giftOrigin}/gift/${token}`;
      const qrCode = await QRCode.toDataURL(url, { errorCorrectionLevel: "H", margin: 1, width: 180 });
      giftCodes.set(item.id, { url, qrCode });
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <Link className="brand" href="/">coastal<span className="brand-period">.</span></Link>
        <div className="admin-topbar-actions">
          <span className="admin-role"><span aria-hidden="true">●</span> Admin workspace</span>
          <form action={logoutAdmin}><button className="admin-logout" type="submit">Sign out</button></form>
        </div>
      </header>
      <AdminNavigation />
      <div className="admin-content">
        <div className="admin-heading">
          <div><p className="eyebrow">Pack with care</p><h1>Customer orders</h1><p>Recent requests, payment status, and delivery details.</p></div>
        </div>
        {orders.length ? (
          <div className="admin-order-list">
            {orders.map((order) => {
              const manualPayment = order.payments.find((payment) => payment.provider === "MANUAL_WHATSAPP");
              return (
                <article className="admin-panel admin-order-card" key={order.id}>
                  <header className="admin-order-header">
                    <div><p className="eyebrow">{order.orderNumber}</p><h2>{order.status.replaceAll("_", " ")}</h2></div>
                    <div><strong>{formatPrice(order.totalPaise)}</strong><span>{manualPayment ? `WhatsApp order · ${manualPayment.status.toLowerCase()}` : order.paymentStatus.toLowerCase()}</span></div>
                  </header>
                  <p className="admin-order-customer">Customer: {snapshotPhone(order.addressSnapshot)} · Shipping {formatPrice(order.shippingPaise)} · Dispatch in {order.dispatchEstimate}</p>
                  <div className="admin-order-items">
                    {order.items.map((item) => (
                      <div key={item.id}>
                        <span>{snapshotName(item.productSnapshot)} × {item.quantity}</span>
                        <strong>{formatPrice(item.unitPricePaise * item.quantity)}</strong>
                      </div>
                    ))}
                  </div>
                  {!order.items.some((item) => item.splitGift) && (
                    <section className="admin-order-address">
                      <p className="eyebrow">Delivery address</p>
                      {addressLines(order.addressSnapshot).map((line, index) => <p key={`${order.id}-address-${index}`}>{line}</p>)}
                    </section>
                  )}
                  {order.items.map((item) => {
                    if (!item.splitGift) return null;
                    const giftCode = giftCodes.get(item.id);
                    return (
                      <div className="admin-split-addresses" key={item.id}>
                        <p className="eyebrow">Split-the-Pair · {formatPrice(item.splitGift.extraShippingPaise)} extra shipping</p>
                        <div className="admin-recipient-grid">
                          <section><h3>Recipient one</h3>{addressLines(item.splitGift.firstRecipient).map((line, index) => <p key={`${item.id}-one-${index}`}>{line}</p>)}</section>
                          <section><h3>Recipient two</h3>{addressLines(item.splitGift.secondRecipient).map((line, index) => <p key={`${item.id}-two-${index}`}>{line}</p>)}</section>
                        </div>
                        {giftCode ? (
                          <div className="order-gift-code">
                            <Image src={giftCode.qrCode} alt="Private Split-the-Pair gift link QR code" width={112} height={112} unoptimized />
                            <div>
                              <strong>Payment verified · gift link ready</strong>
                              <p>Share this private link or QR with the customer. It does not show delivery addresses.</p>
                              <a className="text-link" href={giftCode.url} target="_blank" rel="noreferrer">Open gift page <span aria-hidden="true">↗</span></a>
                            </div>
                          </div>
                        ) : <p className="admin-order-messages">Gift link and QR appear here after payment is verified.</p>}
                      </div>
                    );
                  })}
                  {manualPayment && order.status === "PENDING_PAYMENT" && manualPayment.status === "CREATED" && (
                    <form className="admin-manual-payment" action={markManualPaymentReceived}>
                      <input type="hidden" name="orderId" value={order.id} />
                      <p>Verify the payment in your bank/UPI app before confirming it here.</p>
                      <button className="button button-outline" type="submit">Mark payment received</button>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="admin-panel inventory-empty">{process.env.DATABASE_URL ? "No customer orders yet." : "Connect the store database to view orders."}</div>
        )}
      </div>
    </main>
  );
}
