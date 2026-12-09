// OOPS! RUN feedback page: sends to this site's Worker (/api/feedback), stored on Cloudflare.
// Words come from feedback_i18n.json (the game's own translations) plus EXTRA below.
(() => {
  const EXTRA = {
    vi: { privacy: "Góp ý được gửi thẳng đến đội OOPS! RUN, không qua dịch vụ ngoài. Không cần tài khoản. Đừng ghi mật khẩu hay thông tin nhạy cảm.",
      contact: "Email hoặc tên để chúng tôi trả lời (không bắt buộc)", online: "Đua online",
      sending: "Đang gửi…", ok: "Đã gửi! Cảm ơn bạn đã giúp OOPS! RUN tốt hơn.", empty: "Hãy viết nội dung góp ý.",
      link: "Link ảnh/video phải bắt đầu bằng http:// hoặc https://", too_many: "Bạn gửi hơi nhanh, hãy thử lại sau ít phút.",
      failed: "Chưa gửi được. Kiểm tra mạng rồi thử lại." },
    en: { privacy: "Your feedback goes straight to the OOPS! RUN team, with no outside service. No account needed. Don't include passwords or sensitive data.",
      contact: "Email or name so we can reply (optional)", online: "Online racing",
      sending: "Sending…", ok: "Sent! Thank you for helping make OOPS! RUN better.", empty: "Please write your feedback.",
      link: "The image/video link must start with http:// or https://", too_many: "You're sending a bit fast. Please try again in a few minutes.",
      failed: "Couldn't send. Check your connection and try again." },
    es: { privacy: "Tu opinión llega directamente al equipo de OOPS! RUN, sin servicios externos. No necesitas cuenta. No incluyas contraseñas ni datos sensibles.",
      contact: "Correo o nombre para responderte (opcional)", online: "Carreras en línea",
      sending: "Enviando…", ok: "¡Enviado! Gracias por ayudar a mejorar OOPS! RUN.", empty: "Escribe tu comentario.",
      link: "El enlace debe empezar por http:// o https://", too_many: "Estás enviando muy rápido. Inténtalo de nuevo en unos minutos.",
      failed: "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo." },
    ja: { privacy: "ご意見は外部サービスを通さず、OOPS! RUN チームに直接届きます。アカウント不要です。パスワードや個人情報は書かないでください。",
      contact: "返信用のメールまたは名前（任意）", online: "オンラインレース",
      sending: "送信中…", ok: "送信しました。OOPS! RUN の改善にご協力いただきありがとうございます。", empty: "内容を入力してください。",
      link: "画像・動画のリンクは http:// または https:// で始めてください", too_many: "送信が続いています。数分後にもう一度お試しください。",
      failed: "送信できませんでした。接続を確認して再度お試しください。" },
    ko: { privacy: "의견은 외부 서비스를 거치지 않고 OOPS! RUN 팀에 바로 전달됩니다. 계정이 필요 없습니다. 비밀번호나 민감한 정보는 적지 마세요.",
      contact: "답변을 받을 이메일 또는 이름 (선택)", online: "온라인 레이스",
      sending: "보내는 중…", ok: "보냈습니다! OOPS! RUN을 더 좋게 만들어 주셔서 감사합니다.", empty: "의견을 입력해 주세요.",
      link: "이미지/동영상 링크는 http:// 또는 https:// 로 시작해야 합니다", too_many: "너무 빠르게 보내고 있습니다. 몇 분 후 다시 시도해 주세요.",
      failed: "보내지 못했습니다. 연결을 확인하고 다시 시도해 주세요." },
    zh_CN: { privacy: "你的反馈直接发送给 OOPS! RUN 团队，不经过第三方服务。无需账号。请勿填写密码或敏感信息。",
      contact: "用于回复你的邮箱或名字（可选）", online: "在线竞速",
      sending: "正在发送…", ok: "已发送！感谢你帮助 OOPS! RUN 变得更好。", empty: "请填写反馈内容。",
      link: "图片/视频链接必须以 http:// 或 https:// 开头", too_many: "发送过于频繁，请几分钟后再试。",
      failed: "发送失败。请检查网络后重试。" },
  };
  const params = new URLSearchParams(location.search);
  const pick = (value) => {
    if (!value) return "";
    if (EXTRA[value]) return value;
    const short = value.toLowerCase().replace("-", "_");
    if (short.startsWith("zh")) return "zh_CN";
    return EXTRA[short.slice(0, 2)] ? short.slice(0, 2) : "";
  };
  let code = pick(params.get("lang")) || pick(params.get("hl")) || pick(localStorage.getItem("oops-feedback-lang") || "")
    || pick(navigator.language) || "vi";
  let words = null;
  const $ = (selector) => document.querySelector(selector);
  const form = $("#feedback");
  const result = $("#result");
  const button = form.querySelector("button[type=submit]");

  const x = (key) => (EXTRA[code] || EXTRA.en)[key];
  function translate() {
    document.documentElement.lang = code.replace("_", "-");
    $("#lang").value = code;
    if (words && words[code]) {
      const t = words[code];
      document.title = "OOPS! RUN · " + t[0];
      document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t[Number(el.dataset.t)]; });
      $("#description").placeholder = t[23];
    }
    document.querySelectorAll("[data-x]").forEach((el) => { el.textContent = x(el.dataset.x); });
  }
  function show(kind, text) {
    result.hidden = false;
    result.className = "message " + kind;
    result.textContent = text;
  }

  $("#lang").addEventListener("change", () => {
    code = $("#lang").value;
    localStorage.setItem("oops-feedback-lang", code);
    translate();
  });

  fetch("feedback_i18n.json?v=cf1").then((r) => r.ok ? r.json() : null).then((data) => { words = data; translate(); })
    .catch(() => translate());
  translate();

  let version = "";
  fetch("BUILD_STATUS.txt", { cache: "no-store" }).then((r) => r.ok ? r.text() : "")
    .then((text) => { version = text.replace(/\s+/g, " ").trim().slice(0, 120); }).catch(() => {});

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const description = $("#description").value.trim();
    const media = $("#media").value.trim();
    if (description.length < 3) { show("bad", x("empty")); $("#description").focus(); return; }
    if (media && !/^https?:\/\/\S+$/i.test(media)) { show("bad", x("link")); $("#media").focus(); return; }
    button.disabled = true;
    const label = button.textContent;
    button.textContent = x("sending");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: form.querySelector("input[name=kind]:checked")?.value || "bug",
          area: $("#area").value, rating: $("#rating").value, description,
          details: $("#details").value.trim(), media, contact: $("#contact").value.trim(),
          lang: code, version, website: $("#website").value,
        }),
      });
      const answer = await response.json().catch(() => ({}));
      if (response.ok && answer.ok) {
        show("ok", x("ok"));
        $("#description").value = ""; $("#details").value = ""; $("#media").value = "";
        $("#rating").value = "";
      } else {
        show("bad", x(answer.error === "too_many" ? "too_many" : answer.error === "empty" ? "empty" : "failed"));
      }
    } catch {
      show("bad", x("failed"));
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });

  // Opened from the game in a new tab: "back to game" closes this tab and returns to it.
  document.querySelectorAll(".back-game").forEach((link) => link.addEventListener("click", (event) => {
    if (!window.opener || window.opener.closed) return;
    event.preventDefault();
    try { window.opener.focus(); window.close(); } catch {}
    setTimeout(() => { $("#return-help").hidden = false; }, 250);
  }));
})();
