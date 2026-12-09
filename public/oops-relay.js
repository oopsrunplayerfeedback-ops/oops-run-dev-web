// Bản gốc kết nối tới máy chủ đua cũ trên Render. Trên Cloudflare, máy chủ đua
// (race_relay.js) chạy ngay trên tên miền này tại /ws, nên đổi địa chỉ khi game mở kết nối.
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

// Góp ý & báo lỗi: bản gốc mở Google Biểu mẫu. Trên Cloudflare, góp ý có trang riêng
// /feedback (lưu trên Worker, báo về Gmail), nên khi game mở Google Biểu mẫu thì mở trang này.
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
