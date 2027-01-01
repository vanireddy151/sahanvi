"use client";

import { useEffect, useRef, useState } from "react";

const SECONDS = 5;

// A live camera with a countdown, so the customer can step back into view.
export default function Camera({ onPhoto, onClose, onError }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const [facing, setFacing] = useState("user");
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    let stream;
    let gone = false;
    setReady(false);
    navigator.mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } } })
      .then((opened) => {
        stream = opened;
        if (gone) return stream.getTracks().forEach((track) => track.stop());
        video.current.srcObject = stream;
        return video.current.play();
      })
      .catch((error) => {
        if (gone) return;
        onError(error.name === "NotAllowedError" ? "The camera is blocked. Allow it in your browser, or choose a photo instead." : "We could not open your camera. Please choose a photo instead.");
        onClose();
      });
    return () => {
      gone = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [facing]);

  useEffect(() => {
    if (!count) return undefined;
    const timer = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else take();
    }, 1000);
    return () => clearTimeout(timer);
  }, [count]);

  function take() {
    const { videoWidth: width, videoHeight: height } = video.current;
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width, height });
    canvas.getContext("2d").drawImage(video.current, 0, 0);
    canvas.toBlob((blob) => {
      onPhoto(new File([blob], "me.jpg", { type: "image/jpeg" }));
      onClose();
    }, "image/jpeg", 0.92);
  }

  return (
    <dialog ref={dialog} className="sv-camera" aria-label="Take your photo" onClose={onClose}>
      <video ref={video} className={facing === "user" ? "is-mirror" : ""} playsInline muted onLoadedData={() => setReady(true)} />
      {count ? <b role="status">{count}</b> : null}
      <p>{count ? "Hold still" : "Stand back so we can see you from head to knees"}</p>
      <div className="sv-row">
        <button type="button" className="sv-btn" disabled={!ready || count > 0} onClick={() => setCount(SECONDS)}>Take photo in {SECONDS} seconds</button>
        <button type="button" className="sv-btn sv-btn-quiet" disabled={count > 0} onClick={() => setFacing(facing === "user" ? "environment" : "user")}>Switch camera</button>
        <button type="button" className="sv-btn sv-btn-quiet" onClick={() => dialog.current.close()}>Cancel</button>
      </div>
    </dialog>
  );
}
