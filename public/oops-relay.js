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
