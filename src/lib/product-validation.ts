import { z } from "zod";

export const CategorySlug = z.enum([
  "pairs-and-bff",
  "cartoon-and-fan",
  "devotional",
  "panda-and-cute",
  "beaded-and-initials",
  "stickies",
]);
