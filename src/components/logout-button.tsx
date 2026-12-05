"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [message, setMessage] = useState("");

  async function logout() {
    setIsPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setMessage("We couldn't sign you out. Please try again.");
        setIsPending(false);
        return;
      }
      router.replace("/");
    } catch {
      setMessage("We couldn't reach the account service. Please try again.");
      setIsPending(false);
    }
  }

  return (
    <>
      <button className="account-logout" type="button" onClick={() => void logout()} disabled={isPending}>
        {isPending ? "Signing out..." : "Sign out"}
      </button>
      {message && <p className="login-message" role="alert">{message}</p>}
    </>
  );
}
