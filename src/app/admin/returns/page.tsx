import Link from "next/link";
import { AdminNavigation } from "@/components/admin-navigation";
import { logoutAdmin, reviewReturnRequest } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin-auth";
import { getReturnVideoDownloadUrl, isCloudinaryConfigured } from "@/lib/cloudinary";
import { prisma } from "@/lib/db";

export const metadata = { title: "Return requests" };

function snapshotPhone(snapshot: unknown) {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) && "phone" in snapshot) {
    const phone = snapshot.phone;
    if (typeof phone === "string") return phone;
  }
  return "Phone not provided";
}

export default async function AdminReturnsPage() {
  await requireAdmin();
  const databaseReady = Boolean(process.env.DATABASE_URL);
  const requests = databaseReady
    ? await prisma.returnRequest.findMany({
        include: { order: true },
        orderBy: { requestedAt: "desc" },
      })
    : [];
  const videoConfigured = isCloudinaryConfigured();

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <Link className="brand" href="/">
          <span className="brand-sun" aria-hidden="true">✳</span>
          coastal<span className="brand-period">.</span>
        </Link>
        <div className="admin-topbar-actions">
          <span className="admin-role"><span aria-hidden="true">●</span> Admin workspace</span>
          <form action={logoutAdmin}><button className="admin-logout" type="submit">Sign out</button></form>
        </div>
      </header>
      <AdminNavigation />
      <div className="admin-content">
        <div className="admin-heading">
          <div><p className="eyebrow">A little care goes a long way</p><h1>Return requests</h1><p>Review the customer’s note and required opening video.</p></div>
        </div>
        {!databaseReady ? (
          <section className="admin-setup-notice" role="status"><div><h2>Connect your database</h2><p>Return requests are stored in PostgreSQL.</p></div></section>
        ) : requests.length ? (
          <div className="admin-return-list">
            {requests.map((returnRequest) => (
              <article className="admin-panel admin-return-card" key={returnRequest.id}>
                <div className="admin-return-heading">
                  <div><p className="eyebrow">{returnRequest.order.orderNumber}</p><h2>{snapshotPhone(returnRequest.order.addressSnapshot)}</h2></div>
                  <span className={`order-status order-status-${returnRequest.status.toLowerCase()}`}>{returnRequest.status}</span>
                </div>
                <p className="admin-return-reason">{returnRequest.reason}</p>
                <p className="admin-return-date">Submitted {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(returnRequest.requestedAt)}</p>
                {videoConfigured ? (
                  <a
                    className="button button-outline admin-video-link"
                    href={getReturnVideoDownloadUrl(returnRequest.openingVideoPublicId, returnRequest.openingVideoFormat)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open private video <span aria-hidden="true">↗</span>
                  </a>
                ) : <p className="admin-empty-note">Set Cloudinary credentials to access private return videos.</p>}
                {returnRequest.status === "SUBMITTED" && (
                  <div className="wholesale-review-actions">
                    <form action={reviewReturnRequest}>
                      <input type="hidden" name="requestId" value={returnRequest.id} />
                      <button className="button button-primary" type="submit" name="decision" value="APPROVED">Approve request</button>
                    </form>
                    <form action={reviewReturnRequest}>
                      <input type="hidden" name="requestId" value={returnRequest.id} />
                      <button className="button button-outline" type="submit" name="decision" value="REJECTED">Decline request</button>
                    </form>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : <section className="admin-panel"><p className="admin-empty-note">No return or refund requests have been submitted.</p></section>}
      </div>
    </main>
  );
}
