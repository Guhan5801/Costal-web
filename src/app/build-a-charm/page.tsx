import { connection } from "next/server";
import { BuildACharmBuilder } from "@/components/build-a-charm-builder";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { prisma } from "@/lib/db";
import type { ProductAvailability } from "@prisma/client";

export const metadata = {
  title: "Build-a-Charm",
  description: "Design a phone charm with your choice of strap, beads, initial, and pendant.",
};

export default async function BuildACharmPage() {
  let product: { published: boolean; availability: ProductAvailability } | null = null;
  if (process.env.DATABASE_URL) {
    await connection();
    product = await prisma.product.findUnique({
        where: { slug: "build-a-charm" },
        select: { published: true, availability: true },
      });
  }
  const available = !process.env.DATABASE_URL || Boolean(product?.published && product.availability === "AVAILABLE");

  return (
    <>
      <SiteHeader />
      <main className="studio-page section-wrap">
        <header className="studio-page-heading">
          <p className="eyebrow">A little made-by-you magic</p>
          <h1>Build-a-Charm</h1>
          <p>Pick your colours, add a letter, and make a tiny favourite that feels like you.</p>
        </header>
        <BuildACharmBuilder available={available} />
      </main>
      <SiteFooter />
    </>
  );
}
