import Link from "next/link";
import { CartView } from "@/components/cart-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Your bag" };

export default function CartPage() {
  return (
    <>
      <SiteHeader />
      <main className="cart-page section-wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Your bag</span>
        </nav>
        <div className="cart-page-heading">
          <div><p className="eyebrow">Keep the good things close</p><h1>Your bag.</h1></div>
          <Link className="text-link" href="/shop">Keep browsing <span aria-hidden="true">→</span></Link>
        </div>
        <CartView />
      </main>
      <SiteFooter />
    </>
  );
}
