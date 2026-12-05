import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { prisma } from "@/lib/db";
import { hashGiftToken } from "@/lib/split-gift-token";
import type { Prisma } from "@prisma/client";

export const metadata = {
  title: "A little gift from Coastal",
  robots: { index: false, follow: false },
};

type GiftPageProps = { params: Promise<{ token: string }> };

function recipientName(value: Prisma.JsonValue) {
  if (value && typeof value === "object" && !Array.isArray(value) && "fullName" in value) {
    const fullName = value.fullName;
    if (typeof fullName === "string") return fullName;
  }
  return "your favourite person";
}

function productDetails(value: Prisma.JsonValue) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return {
      name: "name" in value && typeof value.name === "string" ? value.name : "A Coastal pair",
      image: "image" in value && typeof value.image === "string" ? value.image : "/images/charm-pairs.svg",
    };
  }
  return { name: "A Coastal pair", image: "/images/charm-pairs.svg" };
}

export default async function GiftPage({ params }: GiftPageProps) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || !process.env.DATABASE_URL) notFound();
  const gift = await prisma.splitGift.findUnique({
    where: { tokenHash: hashGiftToken(token) },
    include: { orderItem: { include: { order: true } } },
  });
  if (!gift || gift.orderItem.order.paymentStatus !== "CAPTURED") notFound();

  const product = productDetails(gift.orderItem.productSnapshot);
  return (
    <>
      <SiteHeader />
      <main className="gift-page section-wrap">
        <div className="gift-card">
          <p className="eyebrow">A little Coastal surprise</p>
          <h1>A pair is better together.</h1>
          <p className="gift-intro">A phone charm pair is on its way to two lovely people.</p>
          <div className="gift-product-image">
            <Image src={product.image} alt="" fill sizes="(max-width: 600px) 70vw, 320px" />
          </div>
          <h2>{product.name}</h2>
          <div className="gift-recipients">
            <section>
              <span aria-hidden="true">♡</span>
              <h3>For {recipientName(gift.firstRecipient)}</h3>
              <p>{gift.firstMessage || "A little something to make your day brighter."}</p>
            </section>
            <section>
              <span aria-hidden="true">✿</span>
              <h3>For {recipientName(gift.secondRecipient)}</h3>
              <p>{gift.secondMessage || "One for you, one for someone you love."}</p>
            </section>
          </div>
          <p className="gift-privacy-note">This private gift page doesn’t reveal anyone’s delivery address.</p>
          <Link className="button button-primary" href="/shop">Find a little favourite <span aria-hidden="true">↗</span></Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
