"use client";

import { useEffect, useState } from "react";

const errorMessages: Record<string, string> = {
  invalid_phone: "Enter a valid Indian mobile number to continue.",
  invalid_code: "That code didn't match. Try again.",
  code_expired: "That code has expired. Request a fresh one.",
  otp_rate_limited: "Too many code requests. Please wait before trying again.",
  otp_delivery_not_configured: "Login codes aren't set up yet. Please try again later.",
  otp_delivery_failed: "We couldn't send your code just now. Please try again shortly.",
  database_not_configured: "Customer login is unavailable until the database is configured.",
};

export function LoginForm({ next = "/account" }: { next?: string }) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [message, setMessage] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds < 1) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function sendCode() {
    setIsPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const result = await response.json() as { error?: string; resendAfterSeconds?: number };
      if (!response.ok) {
        setMessage(errorMessages[result.error ?? ""] ?? "We couldn't send a code. Please check your number and try again.");
        return;
      }
      setStep("code");
      setCode("");
      setResendSeconds(result.resendAfterSeconds ?? 45);
      setMessage(`We sent a 6-digit code to +91 ${phone.replace(/\D/g, "").slice(-10)}.`);
    } catch {
      setMessage("We couldn't reach the login service. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setMessage(errorMessages[result.error ?? ""] ?? "We couldn't verify that code. Please try again.");
        return;
      }
      window.location.assign(next.startsWith("/") && !next.startsWith("//") ? next : "/account");
    } catch {
      setMessage("We couldn't reach the login service. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="login-form-wrap">
      {step === "phone" ? (
        <form
          className="customer-login-form"
          onSubmit={(event) => {
            event.preventDefault();
            void sendCode();
          }}
        >
          <label htmlFor="phone">Mobile number</label>
          <div className="phone-input">
            <span aria-hidden="true">🇮🇳 +91</span>
            <input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="98765 43210"
              maxLength={16}
              required
            />
          </div>
          <p className="form-help">We’ll send a one-time code to this number. Standard SMS charges may apply.</p>
          <button className="button button-primary login-submit" type="submit" disabled={isPending}>
            {isPending ? "Sending your code..." : "Send my login code"} <span aria-hidden="true">↗</span>
          </button>
        </form>
      ) : (
        <form className="customer-login-form" onSubmit={(event) => void verifyCode(event)}>
          <label htmlFor="otp-code">Your 6-digit code</label>
          <input
            id="otp-code"
            className="otp-code-input"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="· · · · · ·"
            required
          />
          <button className="button button-primary login-submit" type="submit" disabled={isPending || code.length !== 6}>
            {isPending ? "Checking your code..." : "Verify & continue"} <span aria-hidden="true">↗</span>
          </button>
          <div className="login-code-actions">
            <button type="button" className="text-button" disabled={isPending || resendSeconds > 0} onClick={() => void sendCode()}>
              {resendSeconds > 0 ? `Send again in ${resendSeconds}s` : "Send a new code"}
            </button>
            <button type="button" className="text-button" disabled={isPending} onClick={() => { setStep("phone"); setMessage(""); }}>
              Change number
            </button>
          </div>
        </form>
      )}
      {message && (
        <p className={message.startsWith("We sent") ? "login-message login-message-success" : "login-message"} role="status">
          {message}
        </p>
      )}
      <p className="login-privacy-note">Your number stays with Coastal and is only used to keep your account safe.</p>
    </div>
  );
}
