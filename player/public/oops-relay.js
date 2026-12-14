// The game build connects to the old race server on Render. On Cloudflare the race server
// (race_relay.js) runs on this same domain at /ws, so the address is swapped when the game connects.
(() => {
  const local = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws";
  let wrapped;
  Object.defineProperty(window, "oopsOpenRelay", {
    configurable: true,
    get: () => wrapped,
    set: (open) => {
      wrapped = typeof open !== "function" ? open : (endpoint, hello, notify) =>
        open(/onrender\.com/i.test(String(endpoint)) ? local : endpoint, hello, notify);
    },
  });
})();

// Feedback & bug reports: the game build opens a Google Form. On Cloudflare feedback has its own
// page at /feedback (stored on the Worker, emailed to the team), so that page opens instead.
(() => {
  const open = window.open.bind(window);
  window.open = (url, ...rest) => {
    try {
      const target = new URL(String(url), location.href);
      if (/(^|\.)docs\.google\.com$/i.test(target.hostname) && target.pathname.startsWith("/forms/")
          || /(^|\.)forms\.gle$/i.test(target.hostname)) {
        const lang = target.searchParams.get("hl") || target.searchParams.get("lang") || "";
        url = "/feedback" + (lang ? "?lang=" + encodeURIComponent(lang) : "");
      }
    } catch {}
    return open(url, ...rest);
  };
})();
