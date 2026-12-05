import Link from "next/link";

export function AdminNavigation() {
  return (
    <nav className="admin-section-nav" aria-label="Admin sections">
      <Link href="/admin">Products</Link>
      <Link href="/admin/orders">Orders</Link>
      <Link href="/admin/wholesale">Wholesale</Link>
      <Link href="/admin/returns">Returns</Link>
    </nav>
  );
}
