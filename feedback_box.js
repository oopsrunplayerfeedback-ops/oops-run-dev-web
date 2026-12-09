// OOPS! RUN player feedback, stored on Cloudflare (Durable Object with SQLite).
// One instance ("feedback") holds every entry. worker.js talks to it with internal
// requests:  POST /add  ·  GET /list  ·  POST /update  ·  POST /delete  ·  GET /export
// Player IPs are never stored: only a salted hash, kept 1 hour, for the send limit.

export const LIMIT_COUNT = 5;            // at most 5 entries ...
export const LIMIT_WINDOW = 10 * 60e3;   // ... per 10 minutes from one connection
export const MAX_ENTRIES = 50000;        // when full, the oldest handled entries are removed first

export const KINDS = ["bug", "idea", "praise"];
export const STATUSES = ["new", "seen", "done"];
const FIELDS = { kind: 16, area: 60, rating: 2, description: 10000, details: 2000,
  media: 2000, contact: 200, lang: 8, version: 120, device: 300, country: 4 };

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

export class FeedbackBox {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      kind TEXT, area TEXT, rating TEXT, description TEXT, details TEXT, media TEXT,
      contact TEXT, lang TEXT, version TEXT, device TEXT, country TEXT, note TEXT DEFAULT '')`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sends (who TEXT NOT NULL, at INTEGER NOT NULL)`);
  }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      if (request.method === "POST" && url.pathname === "/add") return this.add(await request.json());
      if (request.method === "GET" && url.pathname === "/list") return this.list(url.searchParams);
      if (request.method === "POST" && url.pathname === "/update") return this.update(await request.json());
      if (request.method === "POST" && url.pathname === "/delete") return this.remove(await request.json());
      if (request.method === "GET" && url.pathname === "/export") return this.exportCsv();
    } catch (error) {
      return json({ ok: false, error: "bad_request" }, 400);
    }
    return json({ ok: false, error: "not_found" }, 404);
  }

  add({ entry, who }) {
    const now = Date.now();
    this.sql.exec("DELETE FROM sends WHERE at < ?", now - 60 * 60e3);
    const recent = this.sql.exec("SELECT COUNT(*) AS n FROM sends WHERE who = ? AND at > ?",
      String(who || ""), now - LIMIT_WINDOW).one().n;
    if (recent >= LIMIT_COUNT) return json({ ok: false, error: "too_many" }, 429);

    const clean = {};
    for (const [name, max] of Object.entries(FIELDS)) {
      clean[name] = String(entry?.[name] ?? "").replace(/\u0000/g, "").trim().slice(0, max);
    }
    if (!KINDS.includes(clean.kind)) clean.kind = "bug";
    if (!/^[1-5]?$/.test(clean.rating)) clean.rating = "";
    if (clean.media && !/^https?:\/\//i.test(clean.media)) clean.media = "";
    if (clean.description.length < 3) return json({ ok: false, error: "empty" }, 400);

    const total = this.sql.exec("SELECT COUNT(*) AS n FROM feedback").one().n;
    if (total >= MAX_ENTRIES) {
      this.sql.exec(`DELETE FROM feedback WHERE id IN (SELECT id FROM feedback
        ORDER BY (status = 'done') DESC, id ASC LIMIT ?)`, total - MAX_ENTRIES + 1);
    }
    const id = this.sql.exec(`INSERT INTO feedback
      (created, kind, area, rating, description, details, media, contact, lang, version, device, country)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      now, clean.kind, clean.area, clean.rating, clean.description, clean.details, clean.media,
      clean.contact, clean.lang, clean.version, clean.device, clean.country).one().id;
    this.sql.exec("INSERT INTO sends (who, at) VALUES (?, ?)", String(who || ""), now);
    return json({ ok: true, entry: { id, created: now, status: "new", ...clean } });
  }

  list(params) {
    const where = [];
    const args = [];
    const status = params.get("status");
    const kind = params.get("kind");
    const search = (params.get("q") || "").trim().slice(0, 100);
    if (STATUSES.includes(status)) { where.push("status = ?"); args.push(status); }
    if (KINDS.includes(kind)) { where.push("kind = ?"); args.push(kind); }
    if (search) {
      where.push("(description LIKE ? OR details LIKE ? OR area LIKE ? OR contact LIKE ? OR note LIKE ?)");
      for (let i = 0; i < 5; i++) args.push(`%${search}%`);
    }
    const filter = where.length ? "WHERE " + where.join(" AND ") : "";
    const limit = Math.min(Math.max(parseInt(params.get("limit"), 10) || 100, 1), 500);
    const before = parseInt(params.get("before"), 10);
    const page = Number.isFinite(before) ? (filter ? filter + " AND id < ?" : "WHERE id < ?") : filter;
    const pageArgs = Number.isFinite(before) ? [...args, before] : args;
    const rows = this.sql.exec(`SELECT * FROM feedback ${page} ORDER BY id DESC LIMIT ?`, ...pageArgs, limit).toArray();
    const counts = {};
    for (const row of this.sql.exec("SELECT status, COUNT(*) AS n FROM feedback GROUP BY status")) counts[row.status] = row.n;
    return json({ ok: true, rows, counts, more: rows.length === limit });
  }

  update({ id, status, note }) {
    const row = this.sql.exec("SELECT id FROM feedback WHERE id = ?", Number(id)).toArray()[0];
    if (!row) return json({ ok: false, error: "not_found" }, 404);
    if (status !== undefined) {
      if (!STATUSES.includes(status)) return json({ ok: false, error: "bad_status" }, 400);
      this.sql.exec("UPDATE feedback SET status = ? WHERE id = ?", status, Number(id));
    }
    if (note !== undefined) this.sql.exec("UPDATE feedback SET note = ? WHERE id = ?", String(note).slice(0, 2000), Number(id));
    return json({ ok: true });
  }

  remove({ id }) {
    this.sql.exec("DELETE FROM feedback WHERE id = ?", Number(id));
    return json({ ok: true });
  }

  exportCsv() {
    const columns = ["id", "created", "status", "kind", "area", "rating", "description", "details",
      "media", "contact", "lang", "version", "device", "country", "note"];
    const cell = (value) => {
      let text = value == null ? "" : String(value);
      if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;   // stop spreadsheet formulas
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const lines = [columns.join(",")];
    for (const row of this.sql.exec(`SELECT ${columns.join(", ")} FROM feedback ORDER BY id ASC`)) {
      row.created = new Date(row.created).toISOString();
      lines.push(columns.map((name) => cell(row[name])).join(","));
    }
    return new Response("﻿" + lines.join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="oops-run-gop-y-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }
}
