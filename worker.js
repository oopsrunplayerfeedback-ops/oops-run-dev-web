// OOPS! RUN on Cloudflare Workers: game files + online race relay.
// wss://<this site>/ws goes to the RaceRelay Durable Object (race_relay.js).
// Static files in public/ are served by Cloudflare directly. Only requests for a
// file that is not there reach this code. Workers static assets are limited to
// 25 MiB per file, and Godot's index.wasm is larger, so the build ships
// index.wasm.gz and this Worker returns it as index.wasm with gzip encoding;
// the browser unpacks it before Godot sees it.

export { RaceRelay } from "./race_relay.js";
export { FeedbackBox } from "./feedback_box.js";
export { PlayerStats } from "./player_stats.js";
import { mailFeedback, mailReady } from "./feedback_mail.js";

const PRECOMPRESSED = {
  "/index.wasm": { file: "/index.wasm.gz", type: "application/wasm" },
  "/index.pck": { file: "/index.pck.gz", type: "application/octet-stream" },
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/ws") {
      // Every room lives in one relay instance, like the old single Render server.
      const relay = env.RACE_RELAY.get(env.RACE_RELAY.idFromName("rooms"));
      return relay.fetch(request);
    }
    if (url.pathname === "/feedback" || url.pathname === "/gop-y") {
      return env.ASSETS.fetch(new Request(new URL("/feedback.html" + url.search, url), request));
    }
    if (url.pathname === "/admin") {
      return env.ASSETS.fetch(new Request(new URL("/admin.html", url), request));
    }
    if (url.pathname.startsWith("/api/")) return api(request, env, ctx, url);
    const entry = PRECOMPRESSED[url.pathname];
    if (entry && (request.method === "GET" || request.method === "HEAD")) {
      const packed = await env.ASSETS.fetch(new Request(new URL(entry.file, url), request));
      if (packed.ok) {
        const headers = new Headers(packed.headers);
        headers.set("Content-Type", entry.type);
        headers.set("Content-Encoding", "gzip");
        headers.set("Cache-Control", "public, max-age=0, must-revalidate");
        headers.delete("Content-Length");
        return new Response(request.method === "HEAD" ? null : packed.body, {
          status: 200,
          headers,
          encodeBody: "manual",
        });
      }
    }
    return env.ASSETS.fetch(request);
  },
};

// ------------------------------------------------------------ player counter API
// POST /api/presence  {id}      the game page says "still playing" (player_stats.js)
// GET  /api/stats               { online, total } for the pages to show
async function stats(request, env, url) {
  if (!env.PLAYER_STATS) return reply({ ok: false, error: "not_configured" }, 503);
  const counter = env.PLAYER_STATS.get(env.PLAYER_STATS.idFromName("stats"));
  if (url.pathname === "/api/presence" && request.method === "POST") {
    const origin = request.headers.get("Origin");
    if (origin && new URL(origin).host !== url.host) return reply({ ok: false, error: "origin" }, 403);
    if (Number(request.headers.get("Content-Length") || 0) > 500) return reply({ ok: false, error: "too_large" }, 413);
    let body;
    try { body = await request.json(); } catch { return reply({ ok: false, error: "bad_request" }, 400); }
    const answer = await counter.fetch(new Request("https://stats/ping", {
      method: "POST", body: JSON.stringify({ id: body && body.id, who: await hashWho(request, env) }),
    }));
    return reply(await answer.json());
  }
  if (url.pathname === "/api/stats" && (request.method === "GET" || request.method === "HEAD")) {
    const value = await (await counter.fetch(new Request("https://stats/stats"))).json();
    return new Response(JSON.stringify({ online: value.online, total: value.total }), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=15" },
    });
  }
  return reply({ ok: false, error: "not_found" }, 404);
}

// ------------------------------------------------------------ feedback API
// POST /api/feedback            player sends feedback (from /feedback)
// GET  /api/admin/list          admin: list entries      } every /api/admin call needs the
// POST /api/admin/update        admin: status / note     } header "X-Admin-Key: <ADMIN_KEY>",
// POST /api/admin/delete        admin: delete one        } a secret set in the Cloudflare
// GET  /api/admin/export        admin: CSV for Excel     } dashboard (or ?key= for export)
// POST /api/admin/test-mail     admin: send a test email
const reply = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

function sameKey(given, expected) {
  if (typeof given !== "string" || typeof expected !== "string" || !expected) return false;
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i];
  return diff === 0;
}

async function hashWho(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const data = new TextEncoder().encode((env.ADMIN_KEY || "oops") + "|" + ip);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest).slice(0, 12)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

async function api(request, env, ctx, url) {
  if (url.pathname === "/api/presence" || url.pathname === "/api/stats") return stats(request, env, url);
  const box = env.FEEDBACK_BOX.get(env.FEEDBACK_BOX.idFromName("feedback"));
  const inner = (path, init) => box.fetch(new Request("https://feedback" + path, init));

  if (url.pathname === "/api/feedback" && request.method === "POST") {
    const origin = request.headers.get("Origin");
    if (origin && new URL(origin).host !== url.host) return reply({ ok: false, error: "origin" }, 403);
    if (Number(request.headers.get("Content-Length") || 0) > 30000) return reply({ ok: false, error: "too_large" }, 413);
    let entry;
    try { entry = await request.json(); } catch { return reply({ ok: false, error: "bad_request" }, 400); }
    if (entry && entry.website) return reply({ ok: true });     // honeypot: bots fill the hidden field
    entry.country = request.cf?.country || "";
    entry.device = String(request.headers.get("User-Agent") || "").slice(0, 300);
    const answer = await inner("/add", {
      method: "POST", body: JSON.stringify({ entry, who: await hashWho(request, env) }),
    });
    const result = await answer.json();
    if (result.ok) {
      ctx.waitUntil(mailFeedback(env, result.entry, url.origin + "/admin").catch((error) => {
        console.log("feedback mail failed:", String(error && error.message || error));
      }));
    }
    return reply({ ok: result.ok, id: result.entry?.id, error: result.error }, answer.status);
  }

  if (url.pathname.startsWith("/api/admin/")) {
    if (!env.ADMIN_KEY) return reply({ ok: false, error: "admin_key_not_set" }, 503);
    const key = request.headers.get("X-Admin-Key") || (request.method === "GET" ? url.searchParams.get("key") : "");
    if (!sameKey(key, env.ADMIN_KEY)) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return reply({ ok: false, error: "wrong_key" }, 401);
    }
    const action = url.pathname.slice("/api/admin/".length);
    if (action === "list" && request.method === "GET") {
      const list = await (await inner("/list" + url.search)).json();
      list.mail = mailReady(env);
      return reply(list);
    }
    if (action === "export" && request.method === "GET") return inner("/export");
    if ((action === "update" || action === "delete") && request.method === "POST") {
      return inner("/" + action, { method: "POST", body: await request.text() });
    }
    if (action === "test-mail" && request.method === "POST") {
      try {
        const status = await mailFeedback(env, {
          id: 0, created: Date.now(), kind: "praise", lang: "vi", version: "test",
          description: "Thư thử từ trang quản lý góp ý OOPS! RUN. Nếu bạn đọc được thư này thì báo Gmail đã hoạt động.",
        }, url.origin + "/admin");
        return reply({ ok: status === "sent", status });
      } catch (error) {
        return reply({ ok: false, status: "failed", error: String(error && error.message || error) }, 502);
      }
    }
  }
  return reply({ ok: false, error: "not_found" }, 404);
}
