import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCustomer } from "@/lib/customer-auth";

export const metadata = { title: "Secure checkout" };

export default async function CheckoutPage() {
  if (!process.env.DATABASE_URL) {
    return (
      <>
        <SiteHeader />
        <main className="checkout-setup section-wrap">
          <p className="eyebrow">Almost there</p>
          <h1>Checkout is getting ready.</h1>
          <p>Connect the store database and configure Razorpay before accepting prepaid orders.</p>
          <Link className="button button-outline" href="/cart">Back to your bag <span aria-hidden="true">↗</span></Link>
        </main>
        <SiteFooter />
      </>
    );
  }
  const customer = await getCustomer();
  if (!customer || customer.role !== "CUSTOMER") redirect("/login?next=%2Fcheckout");

  return (
    <>
      <SiteHeader />
      <main className="checkout-page section-wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link><span aria-hidden="true">/</span>
          <Link href="/cart">Your bag</Link><span aria-hidden="true">/</span>
          <span aria-current="page">Secure checkout</span>
        </nav>
        <div className="checkout-heading">
          <div><p className="eyebrow">One more little step</p><h1>Make it yours.</h1></div>
          <p>Signed in as <strong>{customer.phone}</strong></p>
        </div>
        <CheckoutForm customerPhone={customer.phone} customerName={customer.name ?? ""} />
      </main>
      <SiteFooter />
    </>
  );
}
