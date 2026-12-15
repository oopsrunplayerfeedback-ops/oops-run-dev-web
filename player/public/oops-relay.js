// Builds before 32.11.3 connect to the old race server on Render. On Cloudflare the race server
// (race_relay.js) runs on this same domain at /ws, so that address is swapped when the game connects.
// 32.11.3 and later already connect to /ws on this domain; this stays for players with an old cached build.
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

// Feedback & bug reports: builds before 32.11.3 may open a Google Form. On Cloudflare feedback has its own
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

// Player counter: tells the Worker this game page is open, about every 45 seconds while it
// is visible (player_stats.js). It sends only a random id kept in this browser, nothing
// personal. The answer is shown on the loading screen: "N playing now · N players so far".
(() => {
  const KEY = "oops-player-id";
  let id = "";
  try { id = localStorage.getItem(KEY) || ""; } catch {}
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) {
    id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    try { localStorage.setItem(KEY, id); } catch {}
  }
  const WORDS = {
    en: ["{n} playing now", "{n} players so far", "{n} player so far"],
    ko: ["{n}명 플레이 중", "누적 플레이어 {n}명"],
    ja: ["{n}人がプレイ中", "これまでのプレイヤー {n}人"],
    zh: ["{n} 人正在玩", "累计玩家 {n} 人"],
    es: ["{n} jugando ahora", "{n} jugadores en total", "{n} jugador en total"],
  };
  const lang = String(navigator.language || "en").slice(0, 2).toLowerCase();
  const words = WORDS[lang] || WORDS.en;
  const format = (n) => { try { return new Intl.NumberFormat(navigator.language).format(n); } catch { return String(n); } };
  function show(stats) {
    const box = document.getElementById("player-count");
    if (!box || !stats || typeof stats.online !== "number" || typeof stats.total !== "number") return;
    box.querySelector(".online").textContent = words[0].replace("{n}", format(stats.online));
    const totalWord = (stats.total === 1 && words[2]) || words[1]; // "1 player so far", not "1 players"
    box.querySelector(".total").textContent = totalWord.replace("{n}", format(stats.total));
    box.hidden = false;
  }
  async function ping() {
    if (document.visibilityState === "hidden") return;
    try {
      const response = await fetch("/api/presence", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), keepalive: true,
      });
      if (response.ok) show(await response.json());
    } catch {}
  }
  ping();
  setInterval(ping, 45e3);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") ping(); });
})();
