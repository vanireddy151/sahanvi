"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/session";
import { money } from "../../lib/shop";
import { Pill } from "../Dashboard";
import Accounts from "./Accounts";
import Composer from "./Composer";
import { clock, cover, dayKey, when } from "./helpers";

const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const names = { instagram: "Instagram", facebook: "Facebook" };
const pills = { draft: ["Draft"], scheduled: ["Scheduled", "approved"], posting: ["Posting now", "pending"], posted: ["Posted", "approved"], partly: ["Posted in one place", "failed"], failed: ["Not posted", "failed"] };

// Six weeks at most, starting on the Monday before the 1st.
function daysOf(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), index - lead + 1));
}

export default function Planner({ sarees, say, onAdvertise }) {
  const [account, setAccount] = useState(null);
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState("");
  const [month, setMonth] = useState(() => new Date());
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [nextAccount, nextPosts] = await Promise.all([api("/api/marketing/account"), api("/api/marketing/posts")]);
      setAccount(nextAccount);
      setPosts(nextPosts);
      setError("");
    } catch (problem) {
      setError(problem.message);
    }
  }
  useEffect(() => { load(); }, []);

  const going = posts.some((post) => post.state === "posting" || (post.state === "scheduled" && new Date(post.scheduledAt) < new Date()));
  useEffect(() => {
    if (!going) return undefined;
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [going]);

  async function act(job, done) {
    setBusy(true);
    try {
      await job();
      if (done) say(done);
      await load();
    } catch (problem) {
      say(problem.message);
    } finally {
      setBusy(false);
    }
  }

  if (!account) return <div className="sv-empty"><p>{error || "Opening your planner…"}</p>{error ? <button type="button" className="sv-btn" onClick={load}>Try again</button> : null}</div>;

  const today = dayKey(new Date());
  const byTime = (a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt);
  const groups = [
    ["Needs your attention", posts.filter((post) => ["failed", "partly"].includes(post.state))],
    ["Coming up", posts.filter((post) => ["scheduled", "posting"].includes(post.state)).sort(byTime)],
    ["Drafts", posts.filter((post) => post.state === "draft")],
    ["Posted", posts.filter((post) => post.state === "posted").slice(0, 30)]
  ];
  const copy = ({ kind, media, caption, firstComment, sareeCode, instagram, facebook }) => ({ kind, media, caption, firstComment, sareeCode, instagram, facebook });
  const move = (step) => setMonth(new Date(month.getFullYear(), month.getMonth() + step, 1));

  return (
    <>
      <div className="sv-plan-top"><h1>Post planner</h1><button type="button" className="sv-btn" onClick={() => setOpen({})}>Create a post</button></div>
      <Accounts account={account} say={say} onChange={(next) => (next ? setAccount(next) : load())} />

      <div className="sv-plan-month">
        <button type="button" className="sv-link" aria-label="Month before" onClick={() => move(-1)}>‹</button>
        <h2 aria-live="polite">{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
        <button type="button" className="sv-link" aria-label="Next month" onClick={() => move(1)}>›</button>
        {account.connected ? <button type="button" className="sv-link" disabled={busy} onClick={() => act(() => api("/api/marketing/refresh", { method: "POST" }), "Likes and comments are up to date.")}>{busy ? "Updating…" : "Update likes and comments"}</button> : null}
      </div>
      <div className="sv-calendar">
        {week.map((name) => <b key={name}>{name}</b>)}
        {daysOf(month).map((date) => {
          const key = dayKey(date);
          const mine = posts.filter((post) => post.scheduledAt && dayKey(post.scheduledAt) === key).sort(byTime);
          return (
            <div key={key} className={`${date.getMonth() === month.getMonth() ? "" : "is-other"}${key === today ? " is-today" : ""}`}>
              {key >= today ? <button type="button" className="sv-calendar-day" aria-label={`Create a post for ${date.toLocaleDateString("en-IN", { day: "numeric", month: "long" })}`} onClick={() => setOpen({ start: date })}><i>{date.getDate()}</i><span>+</span></button> : <i>{date.getDate()}</i>}
              {mine.map((post) => (
                <a key={post._id} href={`#post-${post._id}`} className={`sv-calendar-post is-${post.state}`} aria-label={`${pills[post.state][0]}, ${when(post.scheduledAt)}`} onClick={(event) => { event.preventDefault(); if (["draft", "scheduled"].includes(post.state)) setOpen({ post }); else document.getElementById(`post-${post._id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>
                  <img src={cover(post)} alt="" /><span>{clock(post.scheduledAt)}</span>
                </a>
              ))}
            </div>
          );
        })}
      </div>

      {!posts.length ? <div className="sv-empty"><h2>Plan your first post</h2><p>Press a date above. Choose a saree, and the photo and words are filled in for you.</p></div> : null}
      {groups.map(([title, list]) => list.length ? (
        <section key={title} className="sv-plan-list">
          <h2>{title}</h2>
          {list.map((post) => (
            <article key={post._id} id={`post-${post._id}`} className="sv-plan-post">
              <img src={cover(post)} alt="" />
              <div>
                <p className="sv-row"><Pill value={pills[post.state][1] || "draft"} label={pills[post.state][0]} />{post.scheduledAt ? <span>{when(post.scheduledAt)}</span> : null}</p>
                <p className="sv-plan-words">{post.caption || "No words yet"}</p>
                {Object.keys(names).filter((place) => post[place].state !== "off").map((place) => (
                  <p key={place} className="sv-plan-place"><b>{names[place]}</b>{post[place].state === "done" ? <>{post[place].likes} likes, {post[place].comments} comments {post[place].link ? <a className="sv-link" href={post[place].link} target="_blank" rel="noopener noreferrer">Open</a> : null}{post[place].commentError ? <span className="sv-error">{post[place].commentError}</span> : null}</> : post[place].state === "failed" ? <span className="sv-error">{post[place].error}</span> : post.state === "draft" ? "When scheduled" : "Waiting"}</p>
                ))}
                {post.orders ? <p><b>{post.orders} order{post.orders === 1 ? "" : "s"}</b> from this post, {money(post.sales)}</p> : null}
                <div className="sv-row">
                  {["draft", "scheduled"].includes(post.state) ? <button type="button" className="sv-link" onClick={() => setOpen({ post })}>{post.state === "draft" ? "Finish and schedule" : "Change"}</button> : null}
                  {["failed", "partly"].includes(post.state) ? <button type="button" className="sv-link" disabled={busy} onClick={() => act(() => api(`/api/marketing/posts/${post._id}/retry`, { method: "POST" }), "Trying again now.")}>Try again</button> : null}
                  <button type="button" className="sv-link" onClick={() => setOpen({ post: copy(post) })}>Use again</button>
                  {post.kind !== "reel" ? <button type="button" className="sv-link" onClick={() => onAdvertise(post)}>Make an ad</button> : null}
                  {post.state !== "posting" ? <button type="button" className="sv-link" disabled={busy} onClick={() => window.confirm(post.state === "posted" || post.state === "partly" ? "Remove this from the planner? It stays on Instagram and Facebook." : "Delete this post?") && act(() => api(`/api/marketing/posts/${post._id}`, { method: "DELETE" }), "Removed from the planner.")}>Delete</button> : null}
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : null)}
      {open ? <Composer {...open} sarees={sarees} account={account} onClose={() => setOpen(null)} onSaved={(words) => { say(words); load(); }} /> : null}
    </>
  );
}
