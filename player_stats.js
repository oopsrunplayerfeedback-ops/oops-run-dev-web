// OOPS! RUN player counter (Durable Object with SQLite). One instance ("stats").
// The game page sends a ping about every 45 seconds while it is open and visible,
// with a random id the browser keeps in localStorage. Nothing personal is stored:
// no IP, no name, only that random id and when it was first and last seen.
//   online = ids seen in the last ONLINE_WINDOW
//   total  = ids ever seen (counting starts the day this was deployed)
// worker.js talks to it with internal requests:  POST /ping  ·  GET /stats

export const ONLINE_WINDOW = 2 * 60e3;   // a player counts as online for 2 minutes after a ping
export const NEW_PER_HOUR = 20;          // at most 20 new ids per hour from one connection

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

export class PlayerStats {
  constructor(ctx, env) {
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, first INTEGER NOT NULL, last INTEGER NOT NULL)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS players_last ON players (last)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS fresh (who TEXT NOT NULL, at INTEGER NOT NULL)`);
    this.cached = null;
  }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      if (request.method === "POST" && url.pathname === "/ping") return json(this.ping(await request.json()));
      if (request.method === "GET" && url.pathname === "/stats") return json(this.stats());
    } catch {
      return json({ ok: false, error: "bad_request" }, 400);
    }
    return json({ ok: false, error: "not_found" }, 404);
  }

  ping({ id, who }) {
    id = String(id || "");
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) return { ok: false, error: "bad_id", ...this.stats() };
    const now = Date.now();
    const known = this.sql.exec("SELECT 1 FROM players WHERE id = ?", id).toArray().length > 0;
    if (known) {
      this.sql.exec("UPDATE players SET last = ? WHERE id = ?", now, id);
    } else {
      // Limit how many new ids one connection can add, so the total cannot be pumped up.
      this.sql.exec("DELETE FROM fresh WHERE at < ?", now - 60 * 60e3);
      const recent = this.sql.exec("SELECT COUNT(*) AS n FROM fresh WHERE who = ?", String(who || "")).one().n;
      if (recent >= NEW_PER_HOUR) return { ok: false, error: "too_many", ...this.stats() };
      this.sql.exec("INSERT INTO fresh (who, at) VALUES (?, ?)", String(who || ""), now);
      this.sql.exec("INSERT INTO players (id, first, last) VALUES (?, ?, ?)", id, now, now);
      this.sql.exec(`INSERT INTO counters (name, value) VALUES ('total', 1)
        ON CONFLICT(name) DO UPDATE SET value = value + 1`);
    }
    this.cached = null;
    return { ok: true, ...this.stats() };
  }

  stats() {
    const now = Date.now();
    if (this.cached && now - this.cached.at < 10e3) return this.cached.value;
    const online = this.sql.exec("SELECT COUNT(*) AS n FROM players WHERE last > ?", now - ONLINE_WINDOW).one().n;
    const row = this.sql.exec("SELECT value FROM counters WHERE name = 'total'").toArray()[0];
    const value = { online, total: row ? row.value : 0 };
    this.cached = { at: now, value };
    return value;
  }
}
