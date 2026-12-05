import Link from "next/link";

const links = [
  { href: "/shop", label: "Shop" },
  { href: "/shop?category=pairs-and-bff", label: "Pairs & BFF" },
  { href: "/blessings", label: "Blessings" },
  { href: "/build-a-charm", label: "Make yours" },
  { href: "/wholesale", label: "Wholesale" },
];

export function SiteHeader() {
  return (
    <>
      <div className="announcement">
        <span>Dispatch in 5-6 days</span>
        <span className="announcement-dot" aria-hidden="true">✳</span>
        <span>Prepaid only, always packed with love</span>
      </div>
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Coastal home">
          <span className="brand-sun" aria-hidden="true">✳</span>
          coastal<span className="brand-period">.</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map((link) => <Link href={link.href} key={link.label}>{link.label}</Link>)}
        </nav>
        <div className="header-actions">
          <Link className="header-admin-link" href="/admin/login">Admin</Link>
          <Link className="header-account-link" href="/account">Account</Link>
          <Link className="header-bag-link" href="/cart">Bag <span aria-hidden="true">♡</span></Link>
          <Link className="header-shop-button" href="/shop">Find your charm <span aria-hidden="true">↗</span></Link>
        </div>
      </header>
    </>
  );
}
