import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getCustomerId } from "@/lib/customer-auth";

export const metadata = { title: "Sign in" };

type LoginPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;
  const destination = next?.startsWith("/") && !next.startsWith("//") ? next : "/account";
  if (await getCustomerId()) redirect(destination);

  return (
    <main className="customer-login-page">
      <Link href="/" className="login-back-link">← Back to Coastal</Link>
      <section className="customer-login-card">
        <Link className="brand" href="/">
          <span className="brand-sun" aria-hidden="true">✳</span>
          coastal<span className="brand-period">.</span>
        </Link>
        <p className="eyebrow">Good to have you here</p>
        <h1>Your little corner.</h1>
        <p className="customer-login-intro">Sign in with your phone to see orders, save favourites, and keep the good things close.</p>
        <LoginForm next={destination} />
        <p className="customer-login-footnote">Prepaid orders only · Dispatch in 5-6 days</p>
      </section>
    </main>
  );
}
