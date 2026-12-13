import Link from "next/link";
import { redirect } from "next/navigation";
import {
  createProduct,
  logoutAdmin,
  setProductAvailability,
  setProductPublished,
  updateProduct,
} from "@/app/admin/actions";
import { categories } from "@/lib/catalog";
import { isAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/db";
import { AdminNavigation } from "@/components/admin-navigation";

export const metadata = { title: "Catalogue" };

export default async function AdminPage() {
  if (!(await isAdminSession())) redirect("/admin/login");
  const databaseReady = Boolean(process.env.DATABASE_URL);
  const inventory = databaseReady
    ? await prisma.product.findMany({ orderBy: { createdAt: "desc" } })
    : [];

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
          <div>
            <p className="eyebrow">The little details</p>
            <h1>Product catalogue</h1>
            <p>Keep the Coastal collection fresh and lovely.</p>
          </div>
          <Link className="button button-outline" href="/shop">View storefront <span aria-hidden="true">↗</span></Link>
        </div>

        {!databaseReady ? (
          <section className="admin-setup-notice" role="status">
            <span className="setup-notice-icon" aria-hidden="true">✳</span>
            <div>
              <h2>Connect your catalogue</h2>
              <p>Add <code>DATABASE_URL</code> to <code>.env</code>, then run <code>npm run db:migrate</code> and <code>npm run db:seed</code>. The sample storefront is already available while you set up PostgreSQL.</p>
            </div>
          </section>
        ) : (
          <>
            <section className="admin-stat-row">
              <article className="admin-stat-card"><span>Products</span><strong>{inventory.length}</strong></article>
              <article className="admin-stat-card"><span>Published</span><strong>{inventory.filter((item) => item.published).length}</strong></article>
              <article className="admin-stat-card"><span>Out of stock</span><strong>{inventory.filter((item) => item.availability === "OUT_OF_STOCK").length}</strong></article>
            </section>
            <div className="admin-columns">
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <div><p className="eyebrow">Add to the collection</p><h2>New product</h2></div>
                  <span className="admin-panel-flower" aria-hidden="true">✿</span>
                </div>
                <form action={createProduct} className="admin-form product-create-form">
                  <label htmlFor="product-name">Product name</label>
                  <input id="product-name" name="name" required minLength={2} maxLength={80} placeholder="e.g. Cloud Nine" />
                  <label htmlFor="product-description">Description</label>
                  <textarea id="product-description" name="description" rows={3} required minLength={10} maxLength={600} placeholder="What makes this little charm special?" />
                  <div className="admin-form-pair">
                    <div><label htmlFor="product-category">Category</label>
                      <select id="product-category" name="categorySlug" required defaultValue={categories[0].slug}>
                        {categories.map((category) => <option value={category.slug} key={category.slug}>{category.name}</option>)}
                      </select>
                    </div>
                    <div><label htmlFor="product-price">Price (₹)</label>
                      <input id="product-price" name="price" type="number" min="1" max="100000" step="1" required placeholder="399" />
                    </div>
                  </div>
                  <label htmlFor="product-image">Image path or Cloudinary URL</label>
                  <input id="product-image" name="image" required maxLength={500} placeholder="/images/charm-cute.svg" />
                  <label htmlFor="product-badge">Small product label</label>
                  <input id="product-badge" name="badge" required minLength={2} maxLength={32} placeholder="Bestseller" />
                  <label className="license-checkbox" htmlFor="product-license">
                    <input id="product-license" name="licenseVerified" type="checkbox" />
                    <span>I have verified rights for any licensed character/product.</span>
                  </label>
                  <button className="button button-primary admin-submit" type="submit">Add product <span aria-hidden="true">↗</span></button>
                </form>
              </section>

              <section className="admin-panel inventory-panel">
                <div className="admin-panel-heading">
                  <div><p className="eyebrow">Your current collection</p><h2>Products <span className="inventory-count">{inventory.length}</span></h2></div>
                  <span className="admin-panel-flower" aria-hidden="true">♡</span>
                </div>
                {inventory.length ? (
                  <ul className="inventory-list">
                    {inventory.map((product) => (
                      <li key={product.id}>
                        <div className="inventory-product">
                          <span className="inventory-dot" aria-hidden="true">✿</span>
                          <span><strong>{product.name}</strong><small>{product.categorySlug.replaceAll("-", " ")}</small></span>
                        </div>
                        <span className="inventory-price">₹{Math.round(product.retailPricePaise / 100)}</span>
                        <span className={`inventory-status ${product.availability === "AVAILABLE" ? "inventory-status-available" : "inventory-status-out"}`}>
                          {product.published ? "Published" : "Archived"} · {product.availability === "AVAILABLE" ? "Available" : "Out of stock"}
                        </span>
                        <details className="inventory-edit">
                          <summary aria-label={`Edit ${product.name}`}>Edit</summary>
                          <form action={updateProduct} className="admin-form">
                            <input type="hidden" name="productId" value={product.id} />
                            <label htmlFor={`edit-name-${product.id}`}>Product name</label>
                            <input id={`edit-name-${product.id}`} name="name" defaultValue={product.name} required minLength={2} maxLength={80} />
                            <label htmlFor={`edit-description-${product.id}`}>Description</label>
                            <textarea id={`edit-description-${product.id}`} name="description" rows={3} defaultValue={product.description} required minLength={10} maxLength={600} />
                            <label htmlFor={`edit-category-${product.id}`}>Category</label>
                            <select id={`edit-category-${product.id}`} name="categorySlug" defaultValue={product.categorySlug} required>
                              {categories.map((category) => <option value={category.slug} key={category.slug}>{category.name}</option>)}
                            </select>
                            <label htmlFor={`edit-price-${product.id}`}>Price (₹)</label>
                            <input id={`edit-price-${product.id}`} name="price" type="number" min="1" max="100000" step="1" defaultValue={product.retailPricePaise / 100} required />
                            <label htmlFor={`edit-image-${product.id}`}>Image path or Cloudinary URL</label>
                            <input id={`edit-image-${product.id}`} name="image" defaultValue={product.image} maxLength={500} required />
                            <label htmlFor={`edit-badge-${product.id}`}>Small product label</label>
                            <input id={`edit-badge-${product.id}`} name="badge" defaultValue={product.badge} minLength={2} maxLength={32} required />
                            <label className="license-checkbox" htmlFor={`edit-license-${product.id}`}>
                              <input id={`edit-license-${product.id}`} name="licenseVerified" type="checkbox" defaultChecked={product.licenseVerified} />
                              <span>Verified licensed-product rights.</span>
                            </label>
                            <button className="button button-outline" type="submit">Save changes</button>
                          </form>
                        </details>
                        <div className="inventory-actions">
                          <form action={setProductAvailability}>
                            <input type="hidden" name="productId" value={product.id} />
                            <input type="hidden" name="availability" value={product.availability === "AVAILABLE" ? "OUT_OF_STOCK" : "AVAILABLE"} />
                            <button className="button button-outline" type="submit">
                              {product.availability === "AVAILABLE" ? "Mark out of stock" : "Mark available"}
                            </button>
                          </form>
                          <form action={setProductPublished}>
                            <input type="hidden" name="productId" value={product.id} />
                            <input type="hidden" name="published" value={product.published ? "false" : "true"} />
                            <button className="button button-outline" type="submit">
                              {product.published ? "Archive" : "Restore"}
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="inventory-empty">
                    <span aria-hidden="true">♡</span>
                    <p>Your catalogue is ready for its first little favourite.</p>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
        <p className="admin-dispatch-note">Store promise: dispatch in 5-6 days · prepaid orders only.</p>
      </div>
    </main>
  );
}
