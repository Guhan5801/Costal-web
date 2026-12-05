"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const errorMessages: Record<string, string> = {
  application_already_approved: "Your wholesale account is already approved.",
  application_already_pending: "Your application is already with our team.",
  database_not_configured: "Wholesale applications are not available until the store database is connected.",
};

export function WholesaleApplicationForm() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitApplication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage("");
    try {
      const response = await fetch("/api/wholesale/apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ businessName, taxId }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(errorMessages[result.error ?? ""] ?? "We couldn't send your application. Please try again.");
        return;
      }
      setMessage("Your application is in. Our team will be in touch after reviewing it.");
      router.refresh();
    } catch {
      setMessage("We couldn't reach the application service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="wholesale-application-form" onSubmit={(event) => void submitApplication(event)}>
      <label htmlFor="wholesale-business-name">Business or shop name</label>
      <input
        id="wholesale-business-name"
        name="businessName"
        autoComplete="organization"
        minLength={2}
        maxLength={120}
        value={businessName}
        onChange={(event) => setBusinessName(event.target.value)}
        required
      />
      <label htmlFor="wholesale-tax-id">GSTIN (optional)</label>
      <input
        id="wholesale-tax-id"
        name="taxId"
        autoComplete="off"
        maxLength={30}
        value={taxId}
        onChange={(event) => setTaxId(event.target.value.toUpperCase())}
      />
      <button className="button button-primary" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Sending your details..." : "Apply for wholesale access"}
        <span aria-hidden="true">↗</span>
      </button>
      {message && <p className="wholesale-form-message" role="status">{message}</p>}
    </form>
  );
}
