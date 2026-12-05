import Link from "next/link";
import { AdminNavigation } from "@/components/admin-navigation";
import { deleteWholesalePrice, logoutAdmin, reviewWholesaleApplication, saveWholesalePrice } from "@/app/admin/actions";
import { formatPrice } from "@/lib/catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/db";

export const metadata = { title: "Wholesale management" };

export default async function AdminWholesalePage() {
  await requireAdmin();
  const databaseReady = Boolean(process.env.DATABASE_URL);
  const [profiles, products, prices] = databaseReady
    ? await Promise.all([
        prisma.wholesaleProfile.findMany({
          include: { user: { select: { phone: true, name: true } } },
          orderBy: { createdAt: "desc" },
        }),
        prisma.product.findMany({
          where: { published: true },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
        prisma.wholesalePrice.findMany({
          include: { product: { select: { name: true } } },
          orderBy: [{ product: { name: "asc" } }, { minimumQuantity: "asc" }],
        }),
      ])
    : [[], [], []];
  const priceByProduct = new Map<string, typeof prices>();
  for (const price of prices) {
    const current = priceByProduct.get(price.productId) ?? [];
    current.push(price);
    priceByProduct.set(price.productId, current);
  }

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
          <div><p className="eyebrow">Good things, shared</p><h1>Wholesale accounts</h1><p>Review buyers and manage private wholesale rates.</p></div>
          <Link className="button button-outline" href="/wholesale">View buyer page <span aria-hidden="true">↗</span></Link>
        </div>
        {!databaseReady ? (
          <section className="admin-setup-notice" role="status"><div><h2>Connect your database</h2><p>Wholesale applications and pricing are stored in PostgreSQL.</p></div></section>
        ) : (
          <>
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><p className="eyebrow">Buyer access</p><h2>Applications <span className="inventory-count">{profiles.length}</span></h2></div></div>
              {profiles.length ? (
                <ul className="wholesale-applicant-list">
                  {profiles.map((profile) => (
                    <li key={profile.id}>
                      <div>
                        <strong>{profile.businessName}</strong>
                        <span>{profile.user.name || profile.user.phone}{profile.taxId ? ` · GSTIN ${profile.taxId}` : ""}</span>
                        <small>Applied {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(profile.createdAt)}</small>
                      </div>
                      <span className={`order-status order-status-${profile.approvalStatus.toLowerCase()}`}>{profile.approvalStatus}</span>
                      {profile.approvalStatus === "PENDING" && (
                        <div className="wholesale-review-actions">
                          <form action={reviewWholesaleApplication}>
                            <input type="hidden" name="profileId" value={profile.id} />
                            <button className="button button-primary" type="submit" name="decision" value="APPROVED">Approve</button>
                          </form>
                          <form action={reviewWholesaleApplication}>
                            <input type="hidden" name="profileId" value={profile.id} />
                            <button className="button button-outline" type="submit" name="decision" value="REJECTED">Decline</button>
                          </form>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p className="admin-empty-note">No wholesale applications yet.</p>}
            </section>

            <section className="admin-panel wholesale-pricing-panel">
              <div className="admin-panel-heading"><div><p className="eyebrow">Approved buyers only</p><h2>Wholesale pricing</h2></div></div>
              <p className="admin-empty-note">Rates and minimum quantities remain hidden from customers until their account is approved.</p>
              <div className="wholesale-admin-product-grid">
                {products.map((product) => (
                  <article className="wholesale-admin-product" key={product.id}>
                    <h3>{product.name}</h3>
                    <form action={saveWholesalePrice} className="wholesale-price-form">
                      <input type="hidden" name="productId" value={product.id} />
                      <label htmlFor={`wholesale-moq-${product.id}`}>Minimum quantity</label>
                      <input id={`wholesale-moq-${product.id}`} name="minimumQuantity" type="number" min="2" max="100000" defaultValue="20" required />
                      <label htmlFor={`wholesale-price-${product.id}`}>Unit price (₹)</label>
                      <input id={`wholesale-price-${product.id}`} name="unitPriceRupees" type="number" min="1" max="100000" step="1" required />
                      <button className="button button-outline" type="submit">Save price</button>
                    </form>
                    {priceByProduct.get(product.id)?.length ? (
                      <ul className="wholesale-existing-prices">
                        {priceByProduct.get(product.id)?.map((price) => (
                          <li key={price.id}>
                            <span>{price.minimumQuantity}+ · {formatPrice(price.unitPricePaise)} each</span>
                            <form action={deleteWholesalePrice}>
                              <input type="hidden" name="priceId" value={price.id} />
                              <button type="submit" className="text-button">Remove</button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="wholesale-not-priced">No wholesale rate set.</p>}
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
