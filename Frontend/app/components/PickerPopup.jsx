"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/session";
import { getChosen, saveChosen } from "../lib/trialRoom";
import { Icon } from "./Header";
import SareePicker from "./SareePicker";

// Choose favourites first, then go on to the Trial Room with them ready.
export default function PickerPopup({ most, onClose }) {
  const dialog = useRef(null);
  const router = useRouter();
  const [sarees, setSarees] = useState(null);
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState("");

  function load() {
    setError("");
    api("/api/sarees")
      .then((list) => {
        setSarees(list);
        setPicked(getChosen().filter((code) => list.some((saree) => saree.code === code)).slice(0, most));
      })
      .catch((problem) => setError(problem.message));
  }
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    load();
  }, []);

  const toggle = (code) => setPicked(picked.includes(code) ? picked.filter((other) => other !== code) : [...picked, code]);

  function goOn() {
    saveChosen(picked);
    dialog.current.close();
    router.push("/try-on?step=photo");
  }

  return (
    <dialog ref={dialog} className="sv-picker" aria-labelledby="picker-title" onClose={onClose} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
      <div className="sv-picker-head">
        <div><h2 id="picker-title">Select your favourite sarees</h2><p>Choose one, two or more, up to {most}. Next, you take your photo.</p></div>
        <button type="button" aria-label="Close" onClick={() => dialog.current.close()}><Icon name="close" /></button>
      </div>
      <div className="sv-picker-body">
        {error ? <div className="sv-empty"><p>{error}</p><button type="button" className="sv-btn" onClick={load}>Try again</button></div>
          : !sarees ? <div className="sv-pick" aria-busy="true" aria-label="Loading sarees">{[1, 2, 3, 4].map((key) => <div className="sv-skeleton" key={key} />)}</div>
          : sarees.length ? <SareePicker sarees={sarees} picked={picked} most={most} onToggle={toggle} />
          : <div className="sv-empty"><p>New sarees are on their way. Please come back soon.</p></div>}
      </div>
      <div className="sv-picker-foot">
        <span>{picked.length ? `${picked.length} saree${picked.length === 1 ? "" : "s"} selected` : "Tap a saree to select it"}</span>
        <button type="button" className="sv-btn" disabled={!picked.length} onClick={goOn}>Continue</button>
      </div>
    </dialog>
  );
}
