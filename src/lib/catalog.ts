export type Category = {
  slug: string;
  name: string;
  theme: string;
  symbol: string;
};

export type ProductAvailability = "AVAILABLE" | "OUT_OF_STOCK";

export type Product = {
  slug: string;
  name: string;
  categorySlug: string;
  categoryName: string;
  description: string;
  pricePaise: number;
  image: string;
  imageAlt: string;
  badge: string;
  art: string;
  availability: ProductAvailability;
};

export const categories: Category[] = [
  { slug: "pairs-and-bff", name: "Pairs & BFF", theme: "pink", symbol: "♡" },
  { slug: "cartoon-and-fan", name: "Cartoon & Fan", theme: "blue", symbol: "✦" },
  { slug: "devotional", name: "Devotional", theme: "cream", symbol: "ॐ" },
  { slug: "panda-and-cute", name: "Panda & Cute", theme: "green", symbol: "✿" },
  { slug: "beaded-and-initials", name: "Beaded & initials", theme: "yellow", symbol: "◌" },
  { slug: "stickies", name: "Stickies", theme: "lilac", symbol: "✧" },
];

const sampleProducts: Omit<Product, "availability">[] = [
  {
    slug: "berry-besties",
    name: "Berry Besties",
    categorySlug: "pairs-and-bff",
    categoryName: "Pairs & BFF",
    description: "Two little berry buddies, made to match with your favourite person. Keep one close and gift one away.",
    pricePaise: 49900,
    image: "/images/charm-pairs.svg",
    imageAlt: "Two strawberry-shaped charms with tiny smiling faces",
    badge: "A pair to share",
    art: "berry",
  },
  {
    slug: "cloud-nine",
    name: "Cloud Nine",
    categorySlug: "panda-and-cute",
    categoryName: "Panda & Cute",
    description: "A dreamy little cloud with a happy face, for days that could use a softer side.",
    pricePaise: 34900,
    image: "/images/charm-cute.svg",
    imageAlt: "A soft cloud charm with a smiling face",
    badge: "Bestseller",
    art: "cloud",
  },
  {
    slug: "little-lotus",
    name: "Little Lotus",
    categorySlug: "devotional",
    categoryName: "Devotional",
    description: "A gentle lotus keepsake, thoughtfully made as a quiet reminder of hope, calm, and new beginnings.",
    pricePaise: 39900,
    image: "/images/charm-devotional.svg",
    imageAlt: "A soft pink lotus pendant on a gold-toned loop",
    badge: "Made with care",
    art: "lotus",
  },
  {
    slug: "sugar-beads",
    name: "Sugar Beads",
    categorySlug: "beaded-and-initials",
    categoryName: "Beaded & initials",
    description: "A happy mix of pastel beads for your daily carry. The little details are what make it yours.",
    pricePaise: 29900,
    image: "/images/charm-beads.svg",
    imageAlt: "Pastel pink, blue, and yellow beads on a phone charm cord",
    badge: "So colourful",
    art: "beads",
  },
  {
    slug: "blue-hour",
    name: "Blue Hour",
    categorySlug: "stickies",
    categoryName: "Stickies",
    description: "A tiny moon-and-star moment in your favourite shade of blue. Easy to love, easy to take along.",
    pricePaise: 27900,
    image: "/images/charm-stickies.svg",
    imageAlt: "Blue moon and star shaped decorative phone charms",
    badge: "New little thing",
    art: "moon",
  },
  {
    slug: "panda-picnic",
    name: "Panda Picnic",
    categorySlug: "panda-and-cute",
    categoryName: "Panda & Cute",
    description: "A round little panda friend with a tiny pink bow. A pocket-sized reminder not to take life too seriously.",
    pricePaise: 44900,
    image: "/images/charm-cute.svg",
    imageAlt: "A smiling panda charm with a pink bow",
    badge: "Panda pal",
    art: "panda",
  },
  {
    slug: "sunny-side-up",
    name: "Sunny Side Up",
    categorySlug: "panda-and-cute",
    categoryName: "Panda & Cute",
    description: "A sunny little smile for your phone. An original Coastal design, made for fans of all things cheerful.",
    pricePaise: 37900,
    image: "/images/charm-fan.svg",
    imageAlt: "An original yellow sunshine character charm",
    badge: "Original design",
    art: "sun",
  },
  {
    slug: "cherry-on-top",
    name: "Cherry on Top",
    categorySlug: "pairs-and-bff",
    categoryName: "Pairs & BFF",
    description: "A pair of juicy cherries to keep together or split between your two favourite phone cases.",
    pricePaise: 52900,
    image: "/images/charm-pairs.svg",
    imageAlt: "A pair of red cherry phone charms connected by a green stem",
    badge: "Best together",
    art: "cherry",
  },
  {
    slug: "golden-glow",
    name: "Golden Glow",
    categorySlug: "devotional",
    categoryName: "Devotional",
    description: "A warm, sunlit charm with a tiny lotus detail. A respectful little keepsake for everyday moments.",
    pricePaise: 42900,
    image: "/images/charm-devotional.svg",
    imageAlt: "A golden sun medallion and lotus flower phone charm",
    badge: "A gentle glow",
    art: "sun",
  },
  {
    slug: "pearl-party",
    name: "Pearl Party",
    categorySlug: "beaded-and-initials",
    categoryName: "Beaded & initials",
    description: "Creamy faux pearls meet sweet pastel accents in a soft, dress-up-your-phone kind of way.",
    pricePaise: 35900,
    image: "/images/charm-beads.svg",
    imageAlt: "Cream and pastel faux pearls arranged on a charm cord",
    badge: "Little classic",
    art: "pearls",
  },
  {
    slug: "starry-eyed",
    name: "Starry Eyed",
    categorySlug: "stickies",
    categoryName: "Stickies",
    description: "Tiny stars and a crescent moon in a dreamy blue palette. For the daydreamer in all of us.",
    pricePaise: 31900,
    image: "/images/charm-stickies.svg",
    imageAlt: "A crescent moon surrounded by little star charms",
    badge: "Dreamy pick",
    art: "stars",
  },
];

export const products: Product[] = sampleProducts.map((product) => ({
  ...product,
  availability: "AVAILABLE",
}));

export function formatPrice(pricePaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(pricePaise / 100);
}
