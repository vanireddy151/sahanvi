"use client";

import { useState } from "react";
import Header from "./Header";
import PasswordInput from "./PasswordInput";
import { apiUrl } from "../lib/api";
import { safeReturnTo } from "../lib/session";

// One form, two pages: /signup for buyers and /sell/register for sellers.
export default function SignupForm({ seller = false }) {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function register(event) {
    event.preventDefault();
    setStatus("");
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());

    if (data.password.trim() !== data.confirmPassword.trim()) {
      setStatus("Passwords do not match. Please type the same password in both fields.");
      return;
    }
    if (data.password.length < 8) {
      setStatus("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(apiUrl("/api/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          phone: data.phone || "",
          password: data.password,
          accountType: seller ? "seller" : "buyer"
        })
      });
      const result = await response.json();

      if (!response.ok) {
        setStatus(result.message || "Registration failed. Please try again.");
        setLoading(false);
        return;
      }

      // Opened again from the email link, so remember where they were going.
      const returnTo = seller ? "/sell#apply" : safeReturnTo(new URLSearchParams(window.location.search).get("returnTo"));
      if (returnTo) localStorage.setItem("sahanvi-return-to", returnTo);
      setDone(true);
    } catch {
      setStatus("Unable to connect. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="next-page">
      <Header />
      <main className="signup-page">
        <section className="signup-page-panel">
          <h1>{seller ? "Register as a seller" : "Register as a buyer"}</h1>
          <p>{seller ? "Step 1 of 2: create your login. Step 2 is your shop, saree, PAN and bank details." : "Create an account to buy sarees and follow your orders."}</p>
          {done ? (
            <div className="auth-success">
              <p>Almost there! We&apos;ve sent a link to your email. Open it to activate your account{seller ? " and continue to step 2, your seller application" : ""}.</p>
              <a className="hero-button" href="/login">Sign In</a>
            </div>
          ) : (
            <>
              <form className="signup-form" onSubmit={register}>
                <label>
                  <span>Full Name</span>
                  <input name="name" placeholder="Your full name" required />
                </label>
                <label>
                  <span>Email Address</span>
                  <input name="email" type="email" placeholder="you@example.com" required />
                </label>
                <label>
                  <span>Mobile Number {seller ? null : <small>(optional)</small>}</span>
                  <input name="phone" type="tel" placeholder="10 digit number" required={seller} />
                </label>
                <label>
                  <span>Password</span>
                  <PasswordInput name="password" placeholder="Minimum 8 characters" autoComplete="new-password" required />
                </label>
                <label>
                  <span>Confirm Password</span>
                  <PasswordInput name="confirmPassword" placeholder="Re-enter password" autoComplete="new-password" required />
                </label>
                <button className="checkout-primary" type="submit" disabled={loading}>
                  {loading ? "Creating account..." : seller ? "Continue" : "Create Account"}
                </button>
                <p className="member-copy">Already have an account? <a href={seller ? "/login?returnTo=/sell" : "/login"}>Sign in</a></p>
                <p className="member-copy">{seller ? <>Only want to buy? <a href="/signup">Register as a buyer</a></> : <>Want to sell your sarees? <a href="/sell/register">Register as a seller</a></>}</p>
              </form>
              {status && <p className="auth-status">{status}</p>}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
