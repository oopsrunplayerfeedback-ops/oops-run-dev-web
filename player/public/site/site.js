// Guide pages: show "playing now / players so far" from /api/stats (counted by the Worker,
// see player_stats.js), and close the language menu when clicking elsewhere.
(() => {
  const box = document.querySelector(".stats");
  const format = (n) => {
    try { return new Intl.NumberFormat(document.documentElement.lang).format(n); } catch { return String(n); }
  };
  async function refresh() {
    if (!box || document.visibilityState === "hidden") return;
    try {
      const response = await fetch("/api/stats", { cache: "no-store" });
      if (!response.ok) return;
      const stats = await response.json();
      if (typeof stats.online !== "number" || typeof stats.total !== "number") return;
      box.querySelectorAll("[data-stat]").forEach((el) => {
        const n = stats[el.dataset.stat];
        const label = (n === 1 && el.dataset.labelOne) || el.dataset.label;
        el.textContent = label.replace("{n}", format(n));
      });
      box.hidden = false;
    } catch {}
  }
  refresh();
  setInterval(refresh, 60e3);

  const menu = document.querySelector("details.lang");
  document.addEventListener("click", (event) => {
    if (menu && menu.open && !menu.contains(event.target)) menu.open = false;
  });
})();
