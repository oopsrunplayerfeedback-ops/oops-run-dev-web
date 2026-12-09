// OOPS! RUN on Cloudflare Workers: game files + online race relay.
// wss://<this site>/ws goes to the RaceRelay Durable Object (race_relay.js).
// Static files in public/ are served by Cloudflare directly. Only requests for a
// file that is not there reach this code. Workers static assets are limited to
// 25 MiB per file, and Godot's index.wasm is larger, so the build ships
// index.wasm.gz and this Worker returns it as index.wasm with gzip encoding;
// the browser unpacks it before Godot sees it.

export { RaceRelay } from "./race_relay.js";

const PRECOMPRESSED = {
  "/index.wasm": { file: "/index.wasm.gz", type: "application/wasm" },
  "/index.pck": { file: "/index.pck.gz", type: "application/octet-stream" },
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/ws") {
      // Every room lives in one relay instance, like the old single Render server.
      const relay = env.RACE_RELAY.get(env.RACE_RELAY.idFromName("rooms"));
      return relay.fetch(request);
    }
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
