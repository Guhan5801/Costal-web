import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCustomer } from "@/lib/customer-auth";
import { deleteReturnVideo, isCloudinaryConfigured, uploadReturnVideo } from "@/lib/cloudinary";
import { prisma } from "@/lib/db";
import { isSameOriginRequest } from "@/lib/http";
import { MAX_RETURN_VIDEO_BYTES } from "@/lib/return-upload";

const returnRequestSchema = z.object({
  orderId: z.string().cuid(),
  reason: z.string().trim().min(10).max(1000),
});

function hasValidVideoSignature(buffer: Buffer, mimeType: string) {
  if (mimeType === "video/webm") {
    return buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  }
  if (mimeType === "video/mp4" || mimeType === "video/quicktime") {
    return buffer.subarray(4, 8).toString("ascii") === "ftyp";
  }
  return false;
}

export async function POST(request: Request) {
  if (!(await isSameOriginRequest(request))) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }
  const customer = await requireCustomer();
  if (!customer) return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "database_not_configured" }, { status: 503 });
  }
  if (!isCloudinaryConfigured()) {
    return NextResponse.json({ error: "video_upload_not_configured" }, { status: 503 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_RETURN_VIDEO_BYTES + 65_536) {
    return NextResponse.json({ error: "video_too_large" }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid_return_request" }, { status: 400 });
  }
  const parsed = returnRequestSchema.safeParse({
    orderId: formData.get("orderId"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) return NextResponse.json({ error: "invalid_return_request" }, { status: 400 });

  const file = formData.get("openingVideo");
  if (!(file instanceof File) || file.size < 12 || file.size > MAX_RETURN_VIDEO_BYTES) {
    return NextResponse.json({ error: "invalid_video_size" }, { status: 400 });
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidVideoSignature(buffer, file.type)) {
    return NextResponse.json({ error: "unsupported_video_type" }, { status: 400 });
  }

  const order = await prisma.order.findFirst({
    where: {
      id: parsed.data.orderId,
      userId: customer.id,
      paymentStatus: "CAPTURED",
      status: { notIn: ["CANCELLED", "REFUNDED"] },
    },
    select: { id: true },
  });
  if (!order) return NextResponse.json({ error: "order_not_eligible" }, { status: 404 });

  const existing = await prisma.returnRequest.findUnique({ where: { orderId: order.id } });
  if (existing) return NextResponse.json({ error: "return_already_requested" }, { status: 409 });

  let uploaded: Awaited<ReturnType<typeof uploadReturnVideo>>;
  try {
    uploaded = await uploadReturnVideo(buffer);
  } catch (error) {
    console.error("Cloudinary return video upload failed:", error instanceof Error ? error.message : "unknown provider error");
    return NextResponse.json({ error: "video_upload_failed" }, { status: 502 });
  }

  try {
    const returnRequest = await prisma.$transaction(async (transaction) => {
      const requestRecord = await transaction.returnRequest.create({
        data: {
          orderId: order.id,
          reason: parsed.data.reason,
          openingVideoPublicId: uploaded.publicId,
          openingVideoFormat: uploaded.format,
        },
        select: { id: true, status: true },
      });
      await transaction.orderHistoryEvent.create({
        data: {
          orderId: order.id,
          type: "RETURN_REQUESTED",
          actor: "CUSTOMER",
          note: "Opening video and return request submitted.",
        },
      });
      return requestRecord;
    });
    return NextResponse.json({ ok: true, ...returnRequest }, { status: 201 });
  } catch (error) {
    try {
      await deleteReturnVideo(uploaded.publicId);
    } catch (cleanupError) {
      console.error("Cloudinary orphaned return video cleanup failed:", cleanupError instanceof Error ? cleanupError.message : "unknown provider error");
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "return_already_requested" }, { status: 409 });
    }
    throw error;
  }
}
