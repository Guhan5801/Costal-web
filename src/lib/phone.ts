import { z } from "zod";

export const IndianPhone = z.string()
  .trim()
  .transform((value) => value.replace(/[\s()-]/g, ""))
  .transform((value) => value.startsWith("+91") ? value.slice(3) : value.startsWith("91") && value.length === 12 ? value.slice(2) : value)
  .refine((value) => /^[6-9]\d{9}$/.test(value), "Enter a valid 10-digit Indian mobile number.")
  .transform((value) => `+91${value}`);

export function msg91Mobile(phone: string) {
  return phone.slice(1);
}
