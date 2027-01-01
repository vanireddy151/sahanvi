"use client";

import { useState } from "react";
import Header from "../components/Header";
import PasswordInput from "../components/PasswordInput";
import { apiUrl } from "../lib/api";
import { safeReturnTo, saveSession } from "../lib/session";

export default function LoginPage() {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [resendStatus, setResendStatus] = useState("");

  async function signIn(event) {
    event.preventDefault();
    setStatus("");
    setUnverifiedEmail("");
    setResendStatus("");
    setLoading(true);
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget).entries());

    try {
      const response = await fetch(apiUrl("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();

      if (!response.ok) {
        setStatus(data.message || "Invalid email or password.");
        if (data.unverified) setUnverifiedEmail(email);
        setLoading(false);
        return;
      }

      saveSession(data);
      const returnTo = safeReturnTo(new URLSearchParams(window.location.search).get("returnTo"));
      window.location.href = returnTo || { admin: "/admin", vendor: "/vendor" }[data.user.role] || "/profile";
    } catch {
      setStatus("Unable to connect. Please try again.");
      setLoading(false);
    }
  }

  async function resendVerification() {
    setResendStatus("Sending…");
    try {
      const response = await fetch(apiUrl("/api/auth/resend-verification"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: unverifiedEmail })
      });
      const data = await response.json();
      setResendStatus(data.message || "Verification email sent.");
    } catch {
      setResendStatus("Unable to connect. Please try again.");
    }
  }

  return (
    <div className="next-page">
      <Header />
      <main className="signup-page">
        <section className="signup-page-panel">
          <h1>Sign In</h1>
          <p>Welcome back to Sahanvi</p>
          <form className="login-form signup-form" onSubmit={signIn}>
            <label>
              <span>Email Address</span>
              <input name="email" type="email" placeholder="you@example.com" required />
            </label>
            <label>
              <span>Password</span>
              <PasswordInput name="password" placeholder="Your password" required />
              <a className="forgot-password-link" href="/forgot-password">Forgot password?</a>
            </label>
            <button className="checkout-primary" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
            <p className="member-copy">New here? <a href="/signup">Register as a buyer</a></p>
            <p className="member-copy">Have sarees to sell? <a href="/sell/register">Register as a seller</a></p>
          </form>
          {status && <p className="auth-status">{status}</p>}
          {unverifiedEmail && (
            <p className="auth-status">
              {resendStatus || (
                <button type="button" className="forgot-password-link" onClick={resendVerification}>
                  Resend verification email
                </button>
              )}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
