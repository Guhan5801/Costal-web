"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_RETURN_VIDEO_BYTES, RETURN_VIDEO_ACCEPT } from "@/lib/return-upload";

const errorMessages: Record<string, string> = {
  database_not_configured: "Return requests are not available until the store database is connected.",
  invalid_video_size: "Choose an opening video no larger than 4 MB.",
  order_not_eligible: "This paid order is not eligible for a return request.",
  return_already_requested: "A request has already been submitted for this order.",
  unsupported_video_type: "Choose an MP4, WebM, or QuickTime video.",
  video_upload_failed: "We couldn't securely upload your video. Please try again.",
  video_upload_not_configured: "Secure video uploads are not configured yet.",
};

export function ReturnRequestForm({
  orderId,
  orderNumber,
}: {
  orderId: string;
  orderNumber: string;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [video, setVideo] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!video) {
      setMessage("Add a short opening video so our team can review your request.");
      return;
    }
    if (video.size > MAX_RETURN_VIDEO_BYTES) {
      setMessage(errorMessages.invalid_video_size);
      return;
    }
    if (!RETURN_VIDEO_ACCEPT.split(",").includes(video.type)) {
      setMessage(errorMessages.unsupported_video_type);
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("orderId", orderId);
      formData.set("reason", reason);
      formData.set("openingVideo", video);
      const response = await fetch("/api/returns", { method: "POST", body: formData });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(errorMessages[result.error ?? ""] ?? "We couldn't submit your request. Please try again.");
        return;
      }
      setMessage(`Your request for order ${orderNumber} has been submitted.`);
      router.refresh();
    } catch {
      setMessage("We couldn't reach the returns service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="return-request-form" onSubmit={(event) => void submitRequest(event)}>
      <label htmlFor={`return-reason-${orderId}`}>What can we help with?</label>
      <textarea
        id={`return-reason-${orderId}`}
        name="reason"
        minLength={10}
        maxLength={1000}
        rows={3}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        required
      />
      <label htmlFor={`return-video-${orderId}`}>Opening video (MP4, WebM, or MOV · max 4 MB)</label>
      <input
        id={`return-video-${orderId}`}
        name="openingVideo"
        type="file"
        accept={RETURN_VIDEO_ACCEPT}
        onChange={(event) => setVideo(event.target.files?.[0] ?? null)}
        required
      />
      <button className="button button-outline" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Uploading securely..." : "Send return / refund request"}
      </button>
      {message && <p className="return-form-message" role="status">{message}</p>}
    </form>
  );
}
