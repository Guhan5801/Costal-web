import { NextResponse } from "next/server";
import { z } from "zod";
import { buildCharmConfigurationSchema, calculateBuildCharmPrice, getBuildCharmSummary } from "@/lib/build-a-charm";
import { isSameOriginRequest } from "@/lib/http";

const quoteSchema = z.object({ configuration: buildCharmConfigurationSchema });

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  const parsed = quoteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_charm_configuration" }, { status: 400 });
  return NextResponse.json({
    unitPricePaise: calculateBuildCharmPrice(parsed.data.configuration),
    summary: getBuildCharmSummary(parsed.data.configuration),
  });
}
