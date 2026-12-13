import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { redirect } from "next/navigation";
import { AdminNavigation } from "@/components/admin-navigation";
import { logoutAdmin, markManualPaymentReceived, updateOrderStatus } from "@/app/admin/actions";
import { isAdminSession } from "@/lib/admin-auth";
import { formatPrice } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { getAllowedOrderTransitions, isOrderStatus, ORDER_STATUS_LABELS } from "@/lib/order-lifecycle";
import { decryptGiftToken } from "@/lib/split-gift-token";
import { getPublicSiteOrigin } from "@/lib/site-url";
import type { OrderHistoryEvent, OrderStatus, Prisma } from "@prisma/client";

export const metadata = { title: "Orders" };

const PAGE_SIZE = 25;

type AdminOrdersPageProps = {
  searchParams: Promise<{ page?: string; status?: string }>;
};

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

function eventTitle(event: OrderHistoryEvent) {
  if (event.type === "ORDER_PLACED") return "Order placed";
  if (event.type === "PAYMENT_CONFIRMED") return "Payment confirmed";
  if (event.type === "PAYMENT_FAILED") return "Payment attempt failed";
  if (event.type === "RETURN_REQUESTED") return "Return requested";
  if (event.type === "RETURN_APPROVED") return "Return approved";
  if (event.type === "RETURN_REJECTED") return "Return rejected";
  if (event.fromStatus && event.toStatus) {
    return `${ORDER_STATUS_LABELS[event.fromStatus]} → ${ORDER_STATUS_LABELS[event.toStatus]}`;
  }
  return event.toStatus ? `Status recorded: ${ORDER_STATUS_LABELS[event.toStatus]}` : "Order status updated";
}

function ordersPageUrl(page: number, status?: OrderStatus) {
  const query = new URLSearchParams({ page: String(page) });
  if (status) query.set("status", status);
  return `/admin/orders?${query.toString()}`;
}

function OrderPagination({
  page,
  pageCount,
  status,
}: {
  page: number;
  pageCount: number;
  status?: OrderStatus;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav className="admin-pagination" aria-label="Order pages">
      {page > 1
        ? <Link className="button button-outline" href={ordersPageUrl(page - 1, status)}>← Newer</Link>
        : <span />}
      <span>Page {page} of {pageCount}</span>
      {page < pageCount
        ? <Link className="button button-outline" href={ordersPageUrl(page + 1, status)}>Older →</Link>
        : <span />}
    </nav>
  );
}

export default async function AdminOrdersPage({ searchParams }: AdminOrdersPageProps) {
  if (!(await isAdminSession())) redirect("/admin/login");
  const params = await searchParams;
  const status = params.status && isOrderStatus(params.status) ? params.status : undefined;
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const where = status ? { status } : {};
  const totalOrders = process.env.DATABASE_URL ? await prisma.order.count({ where }) : 0;
  const pageCount = Math.max(1, Math.ceil(totalOrders / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const orders = process.env.DATABASE_URL
    ? await prisma.order.findMany({
        where,
        include: {
          items: { include: { splitGift: true }, orderBy: { id: "asc" } },
          payments: true,
          historyEvents: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "desc" },
        skip: (currentPage - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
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
          <div><p className="eyebrow">Pack with care</p><h1>Customer orders</h1><p>All orders, payment updates, returns, and delivery status history.</p></div>
        </div>
        {process.env.DATABASE_URL && (
          <div className="admin-order-tools">
            <form className="admin-order-filter" method="get">
              <label htmlFor="order-status-filter">Filter by status</label>
              <select id="order-status-filter" name="status" defaultValue={status ?? ""}>
                <option value="">All statuses</option>
                {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
              <button className="button button-outline" type="submit">Apply</button>
            </form>
            <p>{totalOrders} {totalOrders === 1 ? "order" : "orders"}{status ? ` · ${ORDER_STATUS_LABELS[status]}` : " · All statuses"}</p>
          </div>
        )}
        <OrderPagination page={currentPage} pageCount={pageCount} status={status} />
        {orders.length ? (
          <div className="admin-order-list">
            {orders.map((order) => {
              const manualPayment = order.payments.find((payment) => payment.provider === "MANUAL_WHATSAPP");
              const priorRefundStatus = [...order.historyEvents].reverse().find(
                (event) => event.type === "STATUS_CHANGED" && event.toStatus === "REFUND_REQUESTED",
              )?.fromStatus;
              const allowedTransitions = getAllowedOrderTransitions(order.status, order.paymentStatus, priorRefundStatus);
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
                  {allowedTransitions.length > 0 && (
                    <form className="admin-order-status-form" action={updateOrderStatus}>
                      <input type="hidden" name="orderId" value={order.id} />
                      <label htmlFor={`order-status-${order.id}`}>Update order status</label>
                      <select id={`order-status-${order.id}`} name="status" required defaultValue="">
                        <option value="" disabled>Choose next status</option>
                        {allowedTransitions.map((nextStatus) => (
                          <option value={nextStatus} key={nextStatus}>{ORDER_STATUS_LABELS[nextStatus]}</option>
                        ))}
                      </select>
                      <input name="note" maxLength={500} placeholder="Optional note for the order history" aria-label="Optional order history note" />
                      <button className="button button-outline" type="submit">Save status</button>
                    </form>
                  )}
                  <details className="admin-order-history">
                    <summary>Order activity ({order.historyEvents.length})</summary>
                    {order.historyEvents.length ? (
                      <ol>
                        {order.historyEvents.map((event) => (
                          <li key={event.id}>
                            <div>
                              <strong>{eventTitle(event)}</strong>
                              <span>{event.actor.toLowerCase()} · {event.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</span>
                            </div>
                            {event.note && <p>{event.note}</p>}
                          </li>
                        ))}
                      </ol>
                    ) : <p>No activity recorded.</p>}
                  </details>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="admin-panel inventory-empty">{process.env.DATABASE_URL ? "No customer orders yet." : "Connect the store database to view orders."}</div>
        )}
        <OrderPagination page={currentPage} pageCount={pageCount} status={status} />
      </div>
    </main>
  );
}
