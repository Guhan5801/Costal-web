import { z } from "zod";

export const buildCharmConfigurationSchema = z.object({
  strap: z.enum(["basic", "premium"]),
  beadColor: z.enum(["pastel", "ocean", "sunset", "rainbow"]),
  beadCount: z.number().int().min(0).max(8),
  initial: z.string().regex(/^[A-Z]$/).nullable(),
  pendant: z.enum(["none", "heart", "star", "moon", "lotus"]),
});

export type BuildCharmConfiguration = z.infer<typeof buildCharmConfigurationSchema>;

export const buildCharmStraps = [
  { value: "basic", label: "Cotton cord", pricePaise: 12900 },
  { value: "premium", label: "Braided cord", pricePaise: 17900 },
] as const;

export const buildCharmBeadColors = [
  { value: "pastel", label: "Pastel mix", color: "#e9a1ae" },
  { value: "ocean", label: "Ocean blue", color: "#79b5ca" },
  { value: "sunset", label: "Sunset peach", color: "#efad76" },
  { value: "rainbow", label: "Rainbow", color: "#cf9cbe" },
] as const;

export const buildCharmPendants = [
  { value: "none", label: "No pendant", symbol: "" },
  { value: "heart", label: "Heart", symbol: "♡" },
  { value: "star", label: "Star", symbol: "✦" },
  { value: "moon", label: "Moon", symbol: "☾" },
  { value: "lotus", label: "Lotus", symbol: "✿" },
] as const;

export function calculateBuildCharmPrice(input: unknown) {
  const parsed = buildCharmConfigurationSchema.safeParse(input);
  if (!parsed.success) throw new Error("The Build-a-Charm configuration is invalid.");
  const configuration = parsed.data;
  const strap = buildCharmStraps.find((option) => option.value === configuration.strap);
  if (!strap) throw new Error("The selected strap is unavailable.");
  return strap.pricePaise
    + configuration.beadCount * 1200
    + (configuration.initial ? 3900 : 0)
    + (configuration.pendant === "none" ? 0 : 5900);
}

export function calculateCartUnitPrice(input: {
  productSlug: string;
  retailPricePaise: number;
  variantPriceAdjustmentPaise: number;
  configuration: unknown;
}) {
  if (input.productSlug === "build-a-charm") return calculateBuildCharmPrice(input.configuration);
  if (input.configuration !== null) throw new Error("A regular charm cannot include a custom configuration.");
  return input.retailPricePaise + input.variantPriceAdjustmentPaise;
}

export function getBuildCharmConfigurationKey(input: BuildCharmConfiguration) {
  return JSON.stringify(buildCharmConfigurationSchema.parse(input));
}

export function getBuildCharmSummary(input: unknown) {
  const configuration = buildCharmConfigurationSchema.parse(input);
  const strap = buildCharmStraps.find((option) => option.value === configuration.strap);
  const pendant = buildCharmPendants.find((option) => option.value === configuration.pendant);
  return [
    strap?.label,
    `${configuration.beadCount} ${configuration.beadColor} beads`,
    configuration.initial ? `Initial ${configuration.initial}` : null,
    pendant?.value === "none" ? null : pendant?.label,
  ].filter(Boolean).join(" · ");
}
