// Runs before anything else on every page. For a few seconds after the site is
// updated, a saved copy of a page can ask for files that no longer exist. Then
// the page is loaded again, a few times at most, instead of showing an error.
function recover() {
  const KEY = "sahanvi-reloads";
  let started = false;
  function again() {
    if (started) return;
    let past = [];
    try {
      past = (JSON.parse(sessionStorage.getItem(KEY)) || []).filter((time) => Date.now() - time < 60000);
      if (past.length >= 5) return;
      sessionStorage.setItem(KEY, JSON.stringify([...past, Date.now()]));
    } catch {
      // Without storage we cannot count, so do not risk reloading for ever.
      return;
    }
    started = true;
    document.documentElement.style.visibility = "hidden";
    setTimeout(() => window.location.reload(), 400 + past.length * 1500);
  }
  window.addEventListener("error", (event) => {
    const file = event.target?.src || event.target?.href || "";
    if (file.includes("/_next/static/") || event.error?.name === "ChunkLoadError") again();
  }, true);
  window.addEventListener("unhandledrejection", (event) => {
    if (event.reason?.name === "ChunkLoadError") again();
  });
}

export const recoverScript = `(${recover.toString()})()`;
