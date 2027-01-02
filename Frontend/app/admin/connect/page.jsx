"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/session";

// Facebook sends the admin back here after they give permission.
export default function ConnectPage() {
  const begun = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    const query = new URLSearchParams(window.location.search);
    const [code, state] = [query.get("code"), query.get("state")];
    window.history.replaceState(null, "", "/admin/connect");
    if (!code) return setError("Facebook was not connected. You can try again from the Post planner.");
    api("/api/marketing/connect/finish", { method: "POST", body: { code, state } })
      .then(() => window.location.replace("/admin#planner"))
      .catch((problem) => setError(problem.message));
  }, []);

  return (
    <main className="sv-page"><div className="sv-empty"><h1>{error ? "Not connected yet" : "Connecting…"}</h1><p role="status">{error || "Please wait a moment."}</p>{error ? <Link className="sv-btn" href="/admin#planner">Back to Post planner</Link> : null}</div></main>
  );
}
