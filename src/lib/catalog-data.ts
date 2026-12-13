import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { categories, products, type Product } from "@/lib/catalog";

export async function getCatalogProducts(): Promise<Product[]> {
  if (!process.env.DATABASE_URL) return products;

  await connection();
  const rows = await prisma.product.findMany({
    where: {
      published: true,
      slug: { not: "build-a-charm" },
      OR: [
        { categorySlug: { not: "cartoon-and-fan" } },
        { licenseVerified: true },
      ],
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map((product) => ({
    slug: product.slug,
    name: product.name,
    categorySlug: product.categorySlug,
    categoryName: categories.find((category) => category.slug === product.categorySlug)?.name ?? "Coastal original",
    description: product.description,
    pricePaise: product.retailPricePaise,
    image: product.image,
    imageAlt: `${product.name}, a phone charm from Coastal`,
    badge: product.badge,
    art: product.categorySlug,
    availability: product.availability,
  }));
}
