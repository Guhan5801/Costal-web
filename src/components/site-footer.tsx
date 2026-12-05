import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link className="brand" href="/">
            <span className="brand-sun" aria-hidden="true">✳</span>
            coastal<span className="brand-period">.</span>
          </Link>
          <p>Little things, big joy.<br />Made with love in India.</p>
        </div>
        <div className="footer-links">
          <div>
            <h2>Explore</h2>
            <Link href="/shop">Shop all charms</Link>
            <Link href="/shop?category=pairs-and-bff">Pairs & BFF</Link>
            <Link href="/shop?category=beaded-and-initials">Beaded & initials</Link>
            <Link href="/build-a-charm">Build-a-Charm</Link>
            <Link href="/dangle-studio">Dangle Studio</Link>
            <Link href="/charm-match">Charm Match quiz</Link>
            <Link href="/reels">Reel-to-Cart</Link>
            <Link href="/blessings">Blessing Corner</Link>
            <Link href="/wholesale">Wholesale with Coastal</Link>
          </div>
          <div>
            <h2>The Coastal note</h2>
            <p>Prepaid orders only</p>
            <p>Dispatch in 5-6 days</p>
            <Link href="/admin/login">For the team</Link>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Coastal. Made for the little things.</span>
        <span>Designed with a little extra love ♡</span>
      </div>
    </footer>
  );
}
