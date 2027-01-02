"use client";

import { useEffect, useState } from "react";
import { compressImage } from "../../lib/imageCompression";
import { api } from "../../lib/session";
import { money } from "../../lib/shop";
import { Pill, day } from "../Dashboard";
import { dayKey, goConnect, sareePhotos, small } from "./helpers";

const states = { making: ["Starting", "pending"], running: ["On", "approved"], paused: ["Paused", "pending"], ended: ["Ended"], failed: ["Not started", "failed"] };

function Places({ chosen, onChange }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState([]);
  useEffect(() => {
    if (query.trim().length < 2) return setFound([]);
    let on = true;
    const timer = setTimeout(() => api(`/api/marketing/places?q=${encodeURIComponent(query)}`).then((list) => on && setFound(list)).catch(() => {}), 350);
    return () => { on = false; clearTimeout(timer); };
  }, [query]);
  return (
    <div>
      <label>Where<input type="search" value={query} placeholder="Type a city or state" onChange={(event) => setQuery(event.target.value)} /></label>
      {found.length ? <div className="sv-choice">{found.filter((place) => !chosen.some((one) => one.key === place.key)).map((place) => <button type="button" key={place.key} onClick={() => { onChange([...chosen, place]); setQuery(""); }}>{place.name}</button>)}</div> : null}
      <p className="sv-chosen">{chosen.length ? chosen.map((place) => <button type="button" className="sv-link" key={place.key} aria-label={`Remove ${place.name}`} onClick={() => onChange(chosen.filter((one) => one !== place))}>{place.name} ×</button>) : "All of India"}</p>
    </div>
  );
}

function AdForm({ start, sarees, account, onDone, onCancel }) {
  const first = sarees.find((saree) => saree.code === start?.sareeCode);
  const [goal, setGoal] = useState("leads");
  const [sareeCode, setSareeCode] = useState(start?.sareeCode || "");
  const [imageUrl, setImageUrl] = useState(start?.media?.[0]?.url || "");
  const [text, setText] = useState(start?.caption || "");
  const [headline, setHeadline] = useState(first?.name.slice(0, 60) || "");
  const [name, setName] = useState(first?.name.slice(0, 60) || "");
  const [platforms, setPlatforms] = useState(["instagram", "facebook"]);
  const [dailyBudget, setDailyBudget] = useState("300");
  const [days, setDays] = useState("5");
  const [date, setDate] = useState(dayKey(new Date()));
  const [places, setPlaces] = useState([]);
  const [women, setWomen] = useState(true);
  const [ageMin, setAgeMin] = useState("25");
  const [agreed, setAgreed] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const saree = sarees.find((item) => item.code === sareeCode);
  const total = Number(dailyBudget) * Number(days) || 0;

  function chooseSaree(code) {
    const next = sarees.find((item) => item.code === code);
    setSareeCode(code);
    if (!next) return;
    setImageUrl(sareePhotos(next)[0] || "");
    setHeadline(next.name.slice(0, 60));
    setName(next.name.slice(0, 60));
    setText(`${next.name}, ${money(next.price)}. ${next.kind === "Handloom" ? "Handwoven, from Sahanvi." : "From Sahanvi."}`);
  }

  async function upload(file) {
    if (!file) return;
    setBusy("Uploading…");
    setError("");
    try {
      const form = new FormData();
      form.append("photo", await compressImage(file, { maxSizeMB: 5 }));
      setImageUrl((await api("/api/marketing/photos", { method: "POST", form })).url);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy("");
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy("Starting your ad. This takes about half a minute…");
    setError("");
    try {
      const startAt = date > dayKey(new Date()) ? new Date(`${date}T09:00`).toISOString() : "";
      await api("/api/marketing/ads", { method: "POST", body: { name, goal, imageUrl, text, headline, sareeCode, platforms, dailyBudget: Number(dailyBudget), days: Number(days), agreedTotal: agreed, startAt, places, women, ageMin: Number(ageMin) } });
      onDone(startAt ? `Your ad will start by itself on ${day(startAt)}.` : "Your ad is set. Meta checks it first, which usually takes up to a day.");
    } catch (problem) {
      setError(problem.message);
      setBusy("");
    }
  }

  return (
    <form className="sv-form sv-adform" onSubmit={submit}>
      <h2>New ad</h2>
      <fieldset className="sv-places"><legend>What should people do?</legend>
        <label><input type="radio" name="goal" checked={goal === "leads"} onChange={() => setGoal("leads")} />Leave their name and phone number (goes to Sales leads)</label>
        <label><input type="radio" name="goal" checked={goal === "visits"} onChange={() => setGoal("visits")} />Visit the website to shop</label>
      </fieldset>
      <label>Saree<select value={sareeCode} onChange={(event) => chooseSaree(event.target.value)}><option value="">All new sarees</option>{sarees.map((item) => <option key={item.code} value={item.code}>{item.name} ({item.code})</option>)}</select></label>
      <fieldset className="sv-media"><legend>Photo</legend>
        {[...new Set([imageUrl, ...(start?.media || []).map((item) => item.url), ...(saree ? sareePhotos(saree) : [])])].filter(Boolean).map((url) => <button type="button" key={url} className="sv-media-add" aria-pressed={url === imageUrl} aria-label="Use this photo" onClick={() => setImageUrl(url)}><img src={small(url)} alt="" /></button>)}
        <label className="sv-media-new">Upload<input type="file" accept="image/*" onChange={(event) => { upload(event.target.files?.[0]); event.target.value = ""; }} /></label>
      </fieldset>
      <label>Words<textarea rows="4" maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} required /></label>
      <label>Headline<input maxLength={60} value={headline} onChange={(event) => setHeadline(event.target.value)} required /></label>
      <label>Name of this ad, for you<input maxLength={80} value={name} onChange={(event) => setName(event.target.value)} required /></label>
      <fieldset className="sv-places"><legend>Show on</legend>{[["instagram", "Instagram"], ["facebook", "Facebook"]].map(([place, label]) => <label key={place}><input type="checkbox" checked={platforms.includes(place)} onChange={() => setPlatforms(platforms.includes(place) ? platforms.filter((one) => one !== place) : [...platforms, place])} />{label}</label>)}</fieldset>
      <Places chosen={places} onChange={setPlaces} />
      <div className="sv-form-pair">
        <label>Who<select value={women ? "women" : "all"} onChange={(event) => setWomen(event.target.value === "women")}><option value="women">Women</option><option value="all">Everyone</option></select></label>
        <label>Age from<input type="number" min="18" max="64" value={ageMin} onChange={(event) => setAgeMin(event.target.value)} required /></label>
      </div>
      <div className="sv-form-pair">
        <label>Start date<input type="date" min={dayKey(new Date())} value={date} onChange={(event) => setDate(event.target.value)} required /></label>
        <label>Rupees a day<input type="number" min="100" step="1" value={dailyBudget} onChange={(event) => setDailyBudget(event.target.value)} required /></label>
        <label>Days<input type="number" min="2" max="60" value={days} onChange={(event) => setDays(event.target.value)} required /></label>
      </div>
      <label className="sv-tryon-agree"><input type="checkbox" checked={Boolean(total) && agreed === total} onChange={(event) => setAgreed(event.target.checked ? total : 0)} required /><span>I agree to spend up to <b>{money(total)}</b> in total. Meta takes it from the card or balance in my ad account{total ? ", and may add tax" : ""}.</span></label>
      <div className="sv-row"><button className="sv-btn" type="submit" disabled={Boolean(busy) || !imageUrl || !platforms.length}>{busy ? "Please wait…" : "Start this ad"}</button><button type="button" className="sv-link" onClick={onCancel}>Cancel</button></div>
      <p role="status">{busy}</p>
      <p role="alert" className="sv-error">{error}</p>
      <small>One ad can cost at most {money(account.mostForOneAd)}.</small>
    </form>
  );
}

export default function Ads({ sarees, start, onStarted, say }) {
  const [account, setAccount] = useState(null);
  const [ads, setAds] = useState([]);
  const [making, setMaking] = useState(Boolean(start));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [nextAccount, nextAds] = await Promise.all([api("/api/marketing/account"), api("/api/marketing/ads")]);
      setAccount(nextAccount);
      setAds(nextAds);
      setError("");
    } catch (problem) {
      setError(problem.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function act(job, done) {
    setBusy(true);
    try {
      await job();
      if (done) say(done);
    } catch (problem) {
      say(problem.message);
    } finally {
      setBusy(false);
      await load();
    }
  }
  const finish = () => { setMaking(false); onStarted(); };

  if (!account) return <div className="sv-empty"><p>{error || "Opening your ads…"}</p>{error ? <button type="button" className="sv-btn" onClick={load}>Try again</button> : null}</div>;

  return (
    <>
      <div className="sv-plan-top"><h1>Ads</h1>{account.adsReady && !making ? <button type="button" className="sv-btn" onClick={() => setMaking(true)}>New ad</button> : null}</div>
      {!account.adsReady ? (
        <div className="sv-connect">
          <h2>Turn on ads</h2>
          {account.connected ? <><p>Ads are paid to Meta from your own ad account. Facebook will ask you to allow it, and you must be an admin of that ad account.</p>{account.adAccounts?.length ? <p className="sv-error">None of your ad accounts uses rupees.</p> : null}<button type="button" className="sv-btn" disabled={busy} onClick={() => act(() => goConnect(true))}>Turn on ads</button></> : <><p>First connect Instagram and Facebook in the Post planner.</p><a className="sv-btn" href="#planner">Open Post planner</a></>}
        </div>
      ) : account.adAccounts.length > 1 ? <p className="sv-connect is-on">Ad account <select aria-label="Ad account" value={account.adAccountId} onChange={(event) => act(() => api("/api/marketing/account", { method: "PATCH", body: { adAccountId: event.target.value } }), "Ad account changed.")}>{account.adAccounts.map((item) => <option key={item.id} value={item.id} disabled={item.currency !== "INR"}>{item.name}{item.currency === "INR" ? "" : ` (${item.currency})`}</option>)}</select></p> : null}
      {account.problem ? <p className="sv-error" role="alert">{account.problem}</p> : null}
      {making && account.adsReady ? <AdForm start={start} sarees={sarees} account={account} onCancel={finish} onDone={(words) => { finish(); say(words); load(); }} /> : null}

      {ads.length ? <p className="sv-row"><button type="button" className="sv-link" disabled={busy} onClick={() => act(() => api("/api/marketing/refresh", { method: "POST" }), "Ad figures are up to date.")}>{busy ? "Updating…" : "Update figures"}</button></p> : account.adsReady && !making ? <div className="sv-empty"><h2>No ads yet</h2><p>Choose a saree, a budget and where to show it. It stops by itself on the last day.</p></div> : null}
      {ads.map((ad) => (
        <article key={ad._id} className="sv-plan-post">
          <img src={small(ad.imageUrl)} alt="" />
          <div>
            <p className="sv-row"><Pill value={states[ad.state][1] || "draft"} label={ad.state === "running" && dayKey(ad.startAt) > dayKey(new Date()) ? "Starts by itself" : states[ad.state][0]} /><b>{ad.name}</b><span>{day(ad.startAt)} to {day(ad.endAt)}</span></p>
            {ad.adId ? <dl className="sv-ad-figures"><div><dt>Spent</dt><dd>{money(Math.round(ad.spend))} of {money(ad.total)}</dd></div><div><dt>People reached</dt><dd>{ad.reach.toLocaleString("en-IN")}</dd></div><div><dt>Clicks</dt><dd>{ad.clicks.toLocaleString("en-IN")}</dd></div></dl> : null}
            {ad.review && ["running", "paused"].includes(ad.state) ? <p>{ad.review}</p> : null}
            {ad.error ? <p className="sv-error">{ad.error}</p> : null}
            <div className="sv-row">
              {ad.state === "running" ? <button type="button" className="sv-link" disabled={busy} onClick={() => act(() => api(`/api/marketing/ads/${ad._id}/pause`, { method: "POST" }), "Ad paused. It is not spending now.")}>Pause</button> : null}
              {ad.state === "paused" ? <button type="button" className="sv-link" disabled={busy} onClick={() => act(() => api(`/api/marketing/ads/${ad._id}/resume`, { method: "POST" }), "Ad is on again.")}>Start again</button> : null}
              {["running", "paused"].includes(ad.state) ? <button type="button" className="sv-link" disabled={busy} onClick={() => window.confirm("End this ad for good?") && act(() => api(`/api/marketing/ads/${ad._id}/end`, { method: "POST" }), "Ad ended.")}>End</button> : null}
            </div>
          </div>
        </article>
      ))}
    </>
  );
}
