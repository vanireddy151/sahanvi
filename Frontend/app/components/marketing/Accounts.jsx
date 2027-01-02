"use client";

import { useState } from "react";
import { api } from "../../lib/session";
import { day } from "../Dashboard";
import { goConnect } from "./helpers";

const keyHelp = {
  META_APP_ID: "This should be only a long number.",
  META_APP_SECRET: "This should be 32 letters and numbers. Press Show in Meta before you copy it.",
  BANK_DATA_KEY: "This is too short."
};

function Keys({ keys }) {
  return (
    <ul className="sv-keys">
      {Object.entries(keys).map(([name, state]) => <li key={name} className={state === "ok" ? "is-ok" : undefined}><b>{name}</b> {state === "ok" ? "Found" : state === "wrong" ? `Found, but it does not look right. ${keyHelp[name]}` : "Not found on the server"}</li>)}
    </ul>
  );
}

// What is connected, and how to connect it.
export default function Accounts({ account, onChange, say }) {
  const [busy, setBusy] = useState(false);

  async function run(job) {
    setBusy(true);
    try {
      await job();
    } catch (problem) {
      say(problem.message);
    } finally {
      setBusy(false);
    }
  }
  const connect = () => run(() => goConnect(account.adsReady));
  const choose = (body) => run(async () => onChange({ ...account, ...(await api("/api/marketing/account", { method: "PATCH", body })) }));
  function disconnect() {
    if (!window.confirm("Disconnect Instagram and Facebook? Waiting posts will become drafts. Ads that are running keep running until you end them in Ads.")) return;
    run(async () => {
      say((await api("/api/marketing/account", { method: "DELETE" })).message);
      onChange(null);
    });
  }

  if (!account.appReady) {
    return (
      <div className="sv-connect">
        <h2>Connect Instagram and Facebook</h2>
        <p>One setup is needed first. Until then you can already make drafts.</p>
        <ol>
          <li>Make your Instagram a <b>professional account</b>, and link it to your Facebook Page.</li>
          <li>At <a className="sv-link" href="https://developers.facebook.com/apps" target="_blank" rel="noopener noreferrer">developers.facebook.com/apps</a>, create an app for Instagram, Facebook Pages and ads.</li>
          <li>In its Facebook Login settings, add this under &quot;Valid OAuth Redirect URIs&quot;:<br /><code>{account.returnUrl}</code></li>
          <li>On Render, add the app&apos;s ID and secret as <b>META_APP_ID</b> and <b>META_APP_SECRET</b>.</li>
        </ol>
        {account.keys ? <><h3>What your server has now</h3><Keys keys={account.keys} /><p>After saving in Render, wait about 3 minutes and refresh this page.</p></> : null}
      </div>
    );
  }
  if (!account.connected) {
    return (
      <div className="sv-connect">
        <h2>Connect Instagram and Facebook</h2>
        <p>You sign in on Facebook&apos;s own page. Sahanvi never sees your password.</p>
        {account.keys && Object.values(account.keys).some((state) => state !== "ok") ? <Keys keys={account.keys} /> : null}
        <button type="button" className="sv-btn" disabled={busy} onClick={connect}>{busy ? "Opening Facebook…" : "Connect now"}</button>
      </div>
    );
  }
  return (
    <div className="sv-connect is-on">
      <p>
        <span><b>Facebook</b> {account.pages.length > 1 ? <select aria-label="Facebook Page" value={account.pageId} disabled={busy} onChange={(event) => choose({ pageId: event.target.value })}>{account.pages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select> : account.pageName}</span>
        <span><b>Instagram</b> {account.instagramName ? `@${account.instagramName}` : "Not linked to this Page yet"}</span>
        <button type="button" className="sv-link" disabled={busy} onClick={connect}>Connect again</button>
        <button type="button" className="sv-link" disabled={busy} onClick={disconnect}>Disconnect</button>
      </p>
      {account.problem ? <p className="sv-error" role="alert">{account.problem}</p> : null}
      {account.missing.length ? <p className="sv-error">Facebook did not give every permission. Press Connect again and say yes to all of them, or some posts or comments will not work.</p> : null}
      {account.adsReady && account.userTokenUntil ? <small>For ads, please connect again before {day(account.userTokenUntil)}.</small> : null}
    </div>
  );
}
