"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { apiUrl } from "../lib/api";
import { safeReturnTo, saveSession } from "../lib/session";

function VerifyEmailPanel() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState("Verifying your email…");
  const [done, setDone] = useState(false);
  const [next, setNext] = useState("/");

  useEffect(() => {
    if (!token) {
      setStatus("Invalid verification link.");
      return;
    }

    async function verify() {
      try {
        const response = await fetch(apiUrl("/api/auth/verify-email"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Verification failed.");

        saveSession(data);
        // Sellers often open the email on another device, so the link itself says.
        const fromLink = searchParams.get("for") === "seller" ? "/sell#apply" : "";
        setNext(fromLink || safeReturnTo(localStorage.getItem("sahanvi-return-to")) || "/");
        localStorage.removeItem("sahanvi-return-to");
        setDone(true);
        setStatus("Your email has been verified.");
      } catch (error) {
        setStatus(error.message || "Unable to verify email. Please try again.");
      }
    }

    verify();
  }, [token]);

  return (
    <section className="auth-card">
      <p className="listing-kicker">Account</p>
      <h1>Verify Email</h1>
      <p className="auth-subtitle">{status}</p>
      {done && (
        <div className="auth-success">
          <a className="hero-button" href={next}>{next.startsWith("/sell") ? "Continue to your seller application" : "Continue"}</a>
        </div>
      )}
    </section>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="next-page">
      <Header />
      <main className="auth-page">
        <Suspense fallback={<section className="auth-card"><p>Loading…</p></section>}>
          <VerifyEmailPanel />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
