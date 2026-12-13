import Link from "next/link";
import { WholesaleApplicationForm } from "@/components/wholesale-application-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { formatPrice } from "@/lib/catalog";
import { getCustomer } from "@/lib/customer-auth";
import { prisma } from "@/lib/db";

export const metadata = { title: "Wholesale with Coastal" };

export default async function WholesalePage() {
  const databaseReady = Boolean(process.env.DATABASE_URL);
  const customer = databaseReady ? await getCustomer() : null;
  const profile = customer?.role === "CUSTOMER"
    ? await prisma.wholesaleProfile.findUnique({
        where: { userId: customer.id },
        select: { approvalStatus: true, businessName: true },
      })
    : null;
  const isApproved = customer?.role === "CUSTOMER"
    && customer.wholesaleStatus === "APPROVED"
    && profile?.approvalStatus === "APPROVED";
  const products = isApproved
    ? await prisma.product.findMany({
        where: { published: true },
        include: { wholesalePrices: { orderBy: { minimumQuantity: "asc" } } },
        orderBy: { name: "asc" },
      })
    : [];

  return (
    <>
      <SiteHeader />
      <main className="wholesale-page section-wrap">
        <div className="wholesale-intro">
          <p className="eyebrow">Good things, shared</p>
          <h1>Wholesale with Coastal.</h1>
          <p>Bring little Coastal favourites to your shop. Apply for access and our team will review your business details.</p>
        </div>
        {isApproved ? (
          <section className="wholesale-approved-panel">
            <div className="wholesale-section-heading">
              <div><p className="eyebrow">Your approved account</p><h2>{profile.businessName}</h2></div>
              <span className="wholesale-approved-badge">Approved</span>
            </div>
            <p className="wholesale-private-note">These wholesale rates and minimum quantities are shown only to your approved account.</p>
            {products.length ? (
              <div className="wholesale-price-grid">
                {products.map((product) => (
                  <article className="wholesale-price-card" key={product.id}>
                    <h3>{product.name}</h3>
                    {product.availability === "OUT_OF_STOCK" && <p className="wholesale-stock-status">Currently out of stock</p>}
                    <p>{product.description}</p>
                    {product.wholesalePrices.length ? (
                      <ul>
                        {product.wholesalePrices.map((price) => (
                          <li key={price.id}>
                            <span>Minimum {price.minimumQuantity} pieces</span>
                            <strong>{formatPrice(price.unitPricePaise)} <small>each</small></strong>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="wholesale-not-priced">Wholesale pricing is not available for this charm yet.</p>}
                  </article>
                ))}
              </div>
            ) : <p>There are no published products yet.</p>}
          </section>
        ) : (
          <section className="wholesale-application-panel">
            {!databaseReady ? (
              <div className="wholesale-status-note">
                <h2>Applications are getting ready.</h2>
                <p>Connect the store database before applying for wholesale access.</p>
              </div>
            ) : !customer ? (
              <div className="wholesale-status-note">
                <h2>First, sign in.</h2>
                <p>Use your phone number to create or access your Coastal customer account before applying.</p>
                <Link className="button button-primary" href="/login?next=%2Fwholesale">Sign in to apply <span aria-hidden="true">↗</span></Link>
              </div>
            ) : customer.role !== "CUSTOMER" ? (
              <div className="wholesale-status-note">
                <h2>Wholesale access is for customer accounts.</h2>
                <p>Sign out of the admin workspace before applying with a customer account.</p>
              </div>
            ) : profile?.approvalStatus === "PENDING" ? (
              <div className="wholesale-status-note">
                <h2>Your application is with us.</h2>
                <p>We’ll review your business details and update your account when a decision is made.</p>
              </div>
            ) : profile?.approvalStatus === "REJECTED" ? (
              <div className="wholesale-status-note">
                <h2>Would you like us to take another look?</h2>
                <p>You can update your business details and submit a new application.</p>
                <WholesaleApplicationForm />
              </div>
            ) : (
              <div className="wholesale-status-note">
                <h2>Let’s get to know your shop.</h2>
                <p>Share your business name and, if available, your GSTIN. Wholesale rates and minimum quantities become visible after admin approval.</p>
                <WholesaleApplicationForm />
              </div>
            )}
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
