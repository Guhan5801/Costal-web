import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminNavigation } from "@/components/admin-navigation";
import { logoutAdmin } from "@/app/admin/actions";
import { isAdminSession } from "@/lib/admin-auth";
import { formatPrice } from "@/lib/catalog";
import { prisma } from "@/lib/db";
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

export default async function AdminOrdersPage() {
  if (!(await isAdminSession())) redirect("/admin/login");
  const orders = process.env.DATABASE_URL
    ? await prisma.order.findMany({
        include: {
          user: { select: { phone: true } },
          items: { include: { splitGift: true }, orderBy: { id: "asc" } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      })
    : [];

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
          <div><p className="eyebrow">Pack with care</p><h1>Customer orders</h1><p>Recent orders and private split-pair delivery details.</p></div>
        </div>
        {orders.length ? (
          <div className="admin-order-list">
            {orders.map((order) => (
              <article className="admin-panel admin-order-card" key={order.id}>
                <header className="admin-order-header">
                  <div><p className="eyebrow">{order.orderNumber}</p><h2>{order.status.replaceAll("_", " ")}</h2></div>
                  <div><strong>{formatPrice(order.totalPaise)}</strong><span>{order.paymentStatus.toLowerCase()}</span></div>
                </header>
                <p className="admin-order-customer">Customer: {order.user.phone} · Dispatch in {order.dispatchEstimate}</p>
                {order.items.map((item) => item.splitGift ? (
                  <div className="admin-split-addresses" key={item.id}>
                    <p className="eyebrow">Split-the-Pair · {item.splitGift.extraShippingPaise === 0 ? "No extra shipping" : formatPrice(item.splitGift.extraShippingPaise)}</p>
                    <div className="admin-recipient-grid">
                      <section><h3>Recipient one</h3>{addressLines(item.splitGift.firstRecipient).map((line, index) => <p key={`${item.id}-one-${index}`}>{line}</p>)}</section>
                      <section><h3>Recipient two</h3>{addressLines(item.splitGift.secondRecipient).map((line, index) => <p key={`${item.id}-two-${index}`}>{line}</p>)}</section>
                    </div>
                    <p className="admin-order-messages">Gift notes are shared on the private recipient page.</p>
                  </div>
                ) : null)}
              </article>
            ))}
          </div>
        ) : (
          <div className="admin-panel inventory-empty">{process.env.DATABASE_URL ? "No customer orders yet." : "Connect the store database to view orders."}</div>
        )}
      </div>
    </main>
  );
}
