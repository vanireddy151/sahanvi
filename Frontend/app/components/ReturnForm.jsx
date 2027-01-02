"use client";

import { useState } from "react";
import { api } from "../lib/session";

const reasons = ["Damaged product", "Wrong product received", "Quality concern", "Colour mismatch", "Other"];
const MOST_MB = 100;

// Sends the video straight to private storage, telling us how far it has got.
function upload(file, { url, fields }, onProgress) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    form.append("file", file);
    const request = new XMLHttpRequest();
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100));
    request.onload = () => (request.status < 300 ? resolve(fields.public_id) : reject(new Error("This video could not be uploaded. Please try another one, or email it to orders@sahanvi.com before the time above ends.")));
    request.onerror = () => reject(new Error("The video did not upload. Check your internet and try again."));
    request.open("POST", url);
    request.send(form);
  });
}

export default function ReturnForm({ partId, onSent, onCancel }) {
  const [video, setVideo] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const { reasonType, reason, unused } = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    if (!video) return setError("Please add the video of you opening the parcel.");
    if (video.size > MOST_MB * 1024 * 1024) return setError(`This video is over ${MOST_MB} MB. Please send it at a smaller size, or email it to orders@sahanvi.com.`);
    try {
      setBusy("Starting…");
      const path = `/api/payments/fulfilments/${partId}`;
      const videoId = await upload(video, await api(`${path}/return-video`, { method: "POST" }), (done) => setBusy(done < 100 ? `Uploading your video: ${done}%` : "Checking your video…"));
      setBusy("Sending your request…");
      onSent((await api(`${path}/return`, { method: "POST", body: { reasonType, reason, unused: Boolean(unused), videoId } })).message);
    } catch (problem) {
      setError(problem.message);
      setBusy("");
    }
  }

  return (
    <form className="sv-form sv-return" onSubmit={submit}>
      <label>Reason<select name="reasonType" required>{reasons.map((reason) => <option key={reason}>{reason}</option>)}</select></label>
      <label>What happened?<textarea name="reason" rows="3" required /></label>
      <label>Your parcel opening video (required)<input type="file" accept="video/*" required onChange={(event) => setVideo(event.target.files?.[0] || null)} /><small>One video without cuts, from the sealed parcel until the saree is fully out. Up to {MOST_MB} MB. We cannot accept a return without it.</small></label>
      <label className="sv-tryon-agree"><input type="checkbox" name="unused" required /><span>I have not used or draped this saree. It is in its original Sahanvi packing, with its tags.</span></label>
      <div className="sv-row"><button className="sv-btn" type="submit" disabled={Boolean(busy)}>{busy || "Send request"}</button>{busy ? null : <button type="button" className="sv-link" onClick={onCancel}>Cancel</button>}</div>
      {busy ? <p role="status">Please keep this page open.</p> : null}
      <p role="alert" className="sv-error">{error}</p>
    </form>
  );
}
