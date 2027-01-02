"use client";

import { useState } from "react";
import { api } from "../../lib/session";
import { money } from "../../lib/shop";
import { day } from "../Dashboard";
import { dayKey } from "./helpers";

const sources = { message: "Website message", checkout: "Unfinished payment", trial: "Trial Room", instagram: "Instagram comment", facebook: "Facebook comment", ad_form: "Ad form", manual: "Added by you" };
const statuses = { new: "New", contacted: "Contacted", interested: "Very interested", bought: "Bought", not_interested: "Not interested" };
const digits = (phone) => phone.replace(/\D/g, "").slice(-10);
const from = (value) => (value.startsWith("ad-") ? "Came from an ad" : value ? "Came from a Facebook post" : "");

function Lead({ lead, sarees, onChange, say }) {
  const [note, setNote] = useState(lead.note);
  const save = (body) => api(`/api/marketing/leads/${lead._id}`, { method: "PATCH", body }).then(onChange).catch((problem) => say(problem.message));
  const about = lead.sarees.map((saree) => saree.name || sarees.find((one) => one.code === saree.code)?.name || saree.code).join(", ");
  const hello = `Hello ${lead.name}, this is Sahanvi Handloom Sarees.${about ? ` You were looking at ${about}.` : ""} How can we help you?`;
  const phone = digits(lead.phone);
  return (
    <article className={`sv-job sv-lead is-${lead.status}`}>
      <header><h2>{lead.name}</h2><span>{sources[lead.source]}</span><span>{day(lead.at)}</span><label>Status<select value={lead.status} onChange={(event) => save({ status: event.target.value })}>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></header>
      {lead.text ? <p className="sv-prewrap">{lead.text}</p> : null}
      {about || lead.value ? <p>{about ? <b>{about}</b> : null}{lead.value ? ` ${money(lead.value)}` : ""}</p> : null}
      {lead.cameFrom ? <p>{from(lead.cameFrom)}</p> : null}
      <div className="sv-row">
        {phone.length === 10 ? <><a className="sv-btn" href={`https://wa.me/91${phone}?text=${encodeURIComponent(hello)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a><a className="sv-link" href={`tel:${lead.phone}`}>Call {lead.phone}</a></> : null}
        {lead.email ? <a className="sv-link" href={`mailto:${lead.email}`}>{lead.email}</a> : null}
        {lead.link ? <a className="sv-link" href={lead.link} target="_blank" rel="noopener noreferrer">Reply on the post</a> : null}
      </div>
      <div className="sv-inline">
        <label className="sv-lead-note">Your note<input value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} onBlur={() => note !== lead.note && save({ note })} /></label>
        <label>Remind me on<input type="date" value={lead.followUp ? dayKey(lead.followUp) : ""} onChange={(event) => save({ followUp: event.target.value ? new Date(`${event.target.value}T09:00`).toISOString() : "" })} /></label>
      </div>
    </article>
  );
}

export const isDue = (lead) => Boolean(lead.followUp) && dayKey(lead.followUp) <= dayKey(new Date()) && !["bought", "not_interested"].includes(lead.status);

// Everyone who showed interest, from the website, posts and ads, in one list.
export default function Leads({ leads, sarees, onChange, onReload, say }) {
  const [show, setShow] = useState("open");
  const [source, setSource] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = (test) => leads.filter(test).length;
  const tests = { open: (lead) => !["bought", "not_interested"].includes(lead.status), due: isDue, ...Object.fromEntries(Object.keys(statuses).map((key) => [key, (lead) => lead.status === key])) };
  const list = leads.filter((lead) => tests[show](lead) && (!source || lead.source === source));

  async function refresh() {
    setBusy(true);
    try {
      await api("/api/marketing/refresh", { method: "POST" });
      await onReload();
    } catch (problem) {
      say(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="sv-plan-top"><h1>Sales leads</h1><button type="button" className="sv-btn" onClick={() => setAdding(!adding)}>Add a person</button></div>
      <p>People who asked a question, tried sarees on, did not finish paying, asked the price on a post, or filled in an ad form.</p>
      {adding ? (
        <form className="sv-inline sv-lead-add" onSubmit={async (event) => {
          event.preventDefault();
          try {
            await api("/api/marketing/leads", { method: "POST", body: Object.fromEntries(new FormData(event.currentTarget)) });
            setAdding(false);
            say("Added.");
            onReload();
          } catch (problem) {
            say(problem.message);
          }
        }}>
          <label>Name<input name="name" required /></label><label>Phone<input name="phone" type="tel" required /></label><label className="sv-lead-note">What they want<input name="text" /></label><button className="sv-btn" type="submit">Add</button>
        </form>
      ) : null}
      <div className="sv-choice" role="group" aria-label="Show">
        {[["open", "To follow"], ["due", "Remind today"], ...Object.entries(statuses)].map(([key, label]) => <button type="button" key={key} aria-pressed={show === key} onClick={() => setShow(key)}>{label} {count(tests[key])}</button>)}
      </div>
      <p className="sv-row sv-lead-filter">
        <label>From <select value={source} onChange={(event) => setSource(event.target.value)}><option value="">Everywhere</option>{Object.entries(sources).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <button type="button" className="sv-link" disabled={busy} onClick={refresh}>{busy ? "Checking…" : "Check for new leads"}</button>
      </p>
      {list.length ? list.map((lead) => <Lead key={lead._id} lead={lead} sarees={sarees} onChange={onChange} say={say} />) : <div className="sv-empty"><h2>Nobody here yet</h2><p>New leads arrive by themselves.</p></div>}
    </>
  );
}
