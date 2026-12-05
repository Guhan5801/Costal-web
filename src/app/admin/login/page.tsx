import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAdmin } from "@/app/admin/actions";
import { isAdminSession } from "@/lib/admin-auth";

export const metadata = { title: "Team sign in" };

type AdminLoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const { error } = await searchParams;
  if (await isAdminSession()) redirect("/admin");
  const adminReady = Boolean(
    process.env.DATABASE_URL
    && process.env.COASTAL_ADMIN_PASSWORD
    && process.env.COASTAL_SESSION_SECRET,
  );

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <Link className="brand" href="/">
          <span className="brand-sun" aria-hidden="true">✳</span>
          coastal<span className="brand-period">.</span>
        </Link>
        <p className="eyebrow">Team space</p>
        <h1>Welcome back.</h1>
        <p className="admin-login-description">Sign in to manage the Coastal catalogue.</p>
        {error && adminReady && (
          <p className="admin-login-error" role="alert">
            {error === "rate-limited"
              ? "Too many sign-in attempts. Please wait a little before trying again."
              : "That password didn't match. Please try again."}
          </p>
        )}
        {adminReady ? (
          <form action={loginAdmin} className="admin-form">
            <label htmlFor="admin-password">Admin password</label>
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              minLength={12}
              required
            />
            <button className="button button-primary admin-submit" type="submit">Sign in <span aria-hidden="true">↗</span></button>
          </form>
        ) : (
          <p className="admin-setup-inline" role="status">
            Team sign-in is disabled until PostgreSQL and the admin environment values are configured. See the setup steps in the project README.
          </p>
        )}
        <p className="admin-login-footnote">Team access only. <Link href="/">Back to Coastal</Link></p>
      </section>
    </main>
  );
}
