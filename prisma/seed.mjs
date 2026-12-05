import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const products = [
  {
    slug: "berry-besties",
    name: "Berry Besties",
    description: "Two little berry buddies, made to match with your favourite person.",
    categorySlug: "pairs-and-bff",
    retailPricePaise: 49900,
    badge: "A pair to share",
    image: "/images/charm-pairs.svg",
  },
  {
    slug: "cloud-nine",
    name: "Cloud Nine",
    description: "A dreamy little cloud with a happy face, for days that could use a softer side.",
    categorySlug: "panda-and-cute",
    retailPricePaise: 34900,
    badge: "Bestseller",
    image: "/images/charm-cute.svg",
  },
  {
    slug: "little-lotus",
    name: "Little Lotus",
    description: "A gentle lotus keepsake, thoughtfully made as a quiet reminder of hope and calm.",
    categorySlug: "devotional",
    retailPricePaise: 39900,
    badge: "Made with care",
    image: "/images/charm-devotional.svg",
  },
  {
    slug: "sugar-beads",
    name: "Sugar Beads",
    description: "A happy mix of pastel beads for your daily carry.",
    categorySlug: "beaded-and-initials",
    retailPricePaise: 29900,
    badge: "So colourful",
    image: "/images/charm-beads.svg",
  },
  {
    slug: "blue-hour",
    name: "Blue Hour",
    description: "A tiny moon-and-star moment in your favourite shade of blue.",
    categorySlug: "stickies",
    retailPricePaise: 27900,
    badge: "New little thing",
    image: "/images/charm-stickies.svg",
  },
  {
    slug: "sunny-side-up",
    name: "Sunny Side Up",
    description: "A sunny little smile for your phone. An original Coastal design.",
    categorySlug: "panda-and-cute",
    retailPricePaise: 37900,
    badge: "Original design",
    image: "/images/charm-fan.svg",
  },
  {
    slug: "build-a-charm",
    name: "Build-a-Charm",
    description: "A made-by-you phone charm with your choice of strap, beads, initial, and pendant.",
    categorySlug: "beaded-and-initials",
    retailPricePaise: 12900,
    badge: "Make it yours",
    image: "/images/charm-beads.svg",
  },
];

try {
  for (const product of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: { ...product, published: true },
    });
  }
  console.log(`Seeded ${products.length} Coastal sample products.`);
} finally {
  await prisma.$disconnect();
}
