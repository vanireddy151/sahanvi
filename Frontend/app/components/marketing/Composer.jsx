"use client";

import { useEffect, useRef, useState } from "react";
import { compressImage } from "../../lib/imageCompression";
import { api } from "../../lib/session";
import { Icon } from "../Header";
import { captionFor, dayKey, measure, sareePhotos, small, still, tagsFor, timeKey, when } from "./helpers";

const MOST_VIDEO_MB = 100;
const times = [["11:00", "11 am"], ["13:00", "1 pm"], ["18:00", "6 pm"], ["20:00", "8 pm"]];
const names = { instagram: "Instagram", facebook: "Facebook" };

function sendVideo(file, { url, fields }, onProgress) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    form.append("file", file);
    const request = new XMLHttpRequest();
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100));
    request.onload = () => {
      if (request.status >= 300) return reject(new Error("This video could not be uploaded. Please use an MP4 or MOV video."));
      const { secure_url: saved, width, height, duration } = JSON.parse(request.responseText);
      if (duration < 3 || duration > 900) return reject(new Error("The video must be between 3 seconds and 15 minutes long."));
      return resolve({ url: saved, width, height });
    };
    request.onerror = () => reject(new Error("The video did not upload. Check your internet and try again."));
    request.open("POST", url);
    request.send(form);
  });
}

// Write a post, see it as customers will, and choose when it goes out.
export default function Composer({ post, start, sarees, account, onSaved, onClose }) {
  const dialog = useRef(null);
  const [kind, setKind] = useState(post?.kind === "reel" ? "reel" : "photo");
  const [media, setMedia] = useState(post?.media || []);
  const [sareeCode, setSareeCode] = useState(post?.sareeCode || "");
  const [caption, setCaption] = useState(post?.caption || "");
  const [firstComment, setFirstComment] = useState(post?.firstComment || "");
  const [places, setPlaces] = useState(post ? ["instagram", "facebook"].filter((place) => post[place].state !== "off") : account.connected && !account.instagramId ? ["facebook"] : ["instagram", "facebook"]);
  const [date, setDate] = useState(dayKey(post?.scheduledAt || start || (new Date().getHours() < 20 ? new Date() : Date.now() + 86400000)));
  const [time, setTime] = useState(post?.scheduledAt ? timeKey(post.scheduledAt) : "20:00");
  const [look, setLook] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const changed = useRef(false);

  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

  const saree = sarees.find((item) => item.code === sareeCode);
  const at = new Date(`${date}T${time || "00:00"}`);
  const shown = media[Math.min(look, media.length - 1)];
  const edit = (set) => (value) => { changed.current = true; set(value); };
  const close = () => (!changed.current || window.confirm("Close without saving this post?")) && dialog.current.close();

  async function work(label, job) {
    setBusy(label);
    setError("");
    changed.current = true;
    try {
      await job();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy("");
    }
  }

  function chooseSaree(code) {
    changed.current = true;
    const next = sarees.find((item) => item.code === code);
    // Words the admin typed are never replaced.
    if (!caption || (saree && caption === captionFor(saree))) setCaption(next ? captionFor(next) : "");
    if (!firstComment || firstComment === tagsFor(saree)) setFirstComment(next ? tagsFor(next) : "");
    setSareeCode(code);
    const photo = next && sareePhotos(next)[0];
    if (photo && kind === "photo" && !media.length) work("Opening the photo…", async () => setMedia([await measure(photo)]));
  }

  const addPhotos = (files) => work("Uploading…", async () => {
    for (const file of [...files].slice(0, 10 - media.length)) {
      const form = new FormData();
      form.append("photo", await compressImage(file, { maxSizeMB: 5, maxDimension: 2400 }));
      const saved = await api("/api/marketing/photos", { method: "POST", form });
      setMedia((list) => [...list, saved]);
    }
  });

  const addVideo = (file) => work("Uploading your video: 0%", async () => {
    if (!file) return;
    if (file.size > MOST_VIDEO_MB * 1024 * 1024) throw new Error(`This video is over ${MOST_VIDEO_MB} MB. Please make it smaller.`);
    setMedia([await sendVideo(file, await api("/api/marketing/video", { method: "POST" }), (done) => setBusy(`Uploading your video: ${done}%`))]);
  });

  const toggleSareePhoto = (url) => {
    if (media.some((item) => item.url === url)) return edit(setMedia)(media.filter((item) => item.url !== url));
    return media.length < 10 && work("Opening the photo…", async () => { const item = await measure(url); setMedia((list) => [...list, item]); });
  };

  function save(choice) {
    if (choice === "date" && at < new Date()) return setError("This time has already passed. Please choose a later one, or press Post now.");
    if (choice === "now" && !window.confirm(`Post this on ${places.map((place) => names[place]).join(" and ")} now?`)) return undefined;
    return work("Saving…", async () => {
      const body = { kind, media, caption, firstComment, sareeCode, places, ...(choice === "now" ? { when: "now" } : choice === "date" ? { when: at.toISOString() } : { draftDate: at.toISOString() }) };
      await api(`/api/marketing/posts${post?._id ? `/${post._id}` : ""}`, { method: post?._id ? "PUT" : "POST", body });
      onSaved(choice === "now" ? "Posting now. This takes a minute or two." : choice === "date" ? `It will post by itself on ${when(at)}.` : "Draft saved.");
      dialog.current.close();
    });
  }

  const ready = media.length > 0 && places.length > 0 && !busy;

  return (
    <dialog ref={dialog} className="sv-picker sv-composer" aria-labelledby="composer-title" onClose={onClose} onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className="sv-picker-head">
        <div><h2 id="composer-title">{post?._id ? "Change this post" : "Create a post"}</h2></div>
        <button type="button" aria-label="Close" onClick={close}><Icon name="close" /></button>
      </div>
      <div className="sv-picker-body sv-composer-body">
        <div className="sv-form">
          <div className="sv-choice" role="group" aria-label="What to post">
            {[["photo", "Photos"], ["reel", "Reel video"]].map(([key, label]) => <button type="button" key={key} aria-pressed={kind === key} onClick={() => { if (kind !== key) { setKind(key); setMedia([]); } }}>{label}</button>)}
          </div>

          <label>Saree in this post
            <select value={sareeCode} onChange={(event) => chooseSaree(event.target.value)}><option value="">No saree, or several</option>{sarees.map((item) => <option key={item.code} value={item.code}>{item.name} ({item.code})</option>)}</select>
            <small>Fills in the photo, words and hashtags for you. You can change them all.</small>
          </label>

          {kind === "photo" ? (
            <fieldset className="sv-media">
              <legend>Photos ({media.length} of 10)</legend>
              {media.map((item, index) => <span key={item.url} className="is-in"><img src={small(item.url)} alt={`Photo ${index + 1}`} /><button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => edit(setMedia)(media.filter((other) => other !== item))}><Icon name="close" /></button></span>)}
              {saree ? sareePhotos(saree).filter((url) => !media.some((item) => item.url === url)).map((url) => <button type="button" key={url} className="sv-media-add" aria-label="Add this photo of the saree" onClick={() => toggleSareePhoto(url)}><img src={small(url)} alt="" /><b>Add</b></button>) : null}
              {media.length < 10 ? <label className="sv-media-new">Upload<input type="file" accept="image/*" multiple onChange={(event) => { addPhotos(event.target.files); event.target.value = ""; }} /></label> : null}
            </fieldset>
          ) : (
            <label>Video<input type="file" accept="video/mp4,video/quicktime" onChange={(event) => addVideo(event.target.files?.[0])} /><small>MP4 or MOV, standing upright, 3 seconds to 15 minutes, up to {MOST_VIDEO_MB} MB.</small></label>
          )}

          <label>Words<textarea rows="8" maxLength={2200} value={caption} onChange={(event) => edit(setCaption)(event.target.value)} /><small>{caption.length} of 2,200 letters.{places.includes("facebook") && saree ? " Facebook also gets a link to the saree." : ""}</small></label>
          <label>First comment<textarea rows="2" maxLength={1000} value={firstComment} onChange={(event) => edit(setFirstComment)(event.target.value)} /><small>Hashtags look neater here. It is added straight after posting.</small></label>

          <fieldset className="sv-places"><legend>Post on</legend>
            {Object.entries(names).map(([place, label]) => <label key={place}><input type="checkbox" checked={places.includes(place)} onChange={() => edit(setPlaces)(places.includes(place) ? places.filter((other) => other !== place) : [...places, place])} />{label}</label>)}
          </fieldset>

          <div className="sv-form-pair">
            <label>Date<input type="date" value={date} min={dayKey(new Date())} onChange={(event) => edit(setDate)(event.target.value)} /></label>
            <label>Time<input type="time" value={time} onChange={(event) => edit(setTime)(event.target.value)} /></label>
          </div>
          <div className="sv-choice" role="group" aria-label="Quick times">{times.map(([value, label]) => <button type="button" key={value} aria-pressed={time === value} onClick={() => edit(setTime)(value)}>{label}</button>)}</div>
        </div>

        <div className="sv-preview" aria-label="Preview">
          <p><b>{account.instagramName || "sahanvibyswapnavani"}</b></p>
          <div className="sv-preview-photo">
            {shown ? (kind === "reel" ? <video src={shown.url} poster={still(shown.url)} controls playsInline /> : <img src={shown.url} alt="How the post will look" />) : <p>{busy || "Your photo or video shows here."}</p>}
            {kind === "photo" && media.length > 1 ? <span>{media.map((item, index) => <button type="button" key={item.url} aria-label={`Show photo ${index + 1}`} aria-pressed={item === shown} onClick={() => setLook(index)} />)}</span> : null}
          </div>
          <p className="sv-prewrap">{caption || "Your words show here."}</p>
          {firstComment ? <p className="sv-preview-note">{firstComment}</p> : null}
        </div>
      </div>
      <div className="sv-picker-foot">
        <p role="status" className={error ? "sv-error" : undefined}>{error || busy || (account.connected ? `Will post on ${when(at)}` : "Connect Instagram and Facebook to schedule. You can save a draft now.")}</p>
        <div className="sv-row">
          <button type="button" className="sv-link" disabled={!media.length || Boolean(busy)} onClick={() => save("draft")}>Save draft</button>
          <button type="button" className="sv-btn sv-btn-quiet" disabled={!ready || !account.connected} onClick={() => save("now")}>Post now</button>
          <button type="button" className="sv-btn" disabled={!ready || !account.connected} onClick={() => save("date")}>Schedule</button>
        </div>
      </div>
    </dialog>
  );
}
