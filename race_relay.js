// OOPS! RUN online race relay as a Cloudflare Durable Object.
//
// Same protocol as the previous Render server, so every game build keeps working:
//   client -> server  {"op":"create"|"join","protocol":1,"code":"ABCD2345"}
//                     {"op":"rpc","to":0|id,"method":"_x","data":"<base64>"}
//                     {"op":"kick","id":n}   (host only)
//                     {"op":"ping"}          (answered by the runtime, see setWebSocketAutoResponse)
//   server -> client  {"op":"welcome","id":n,"code":"ABCD2345"}   host is always id 1
//                     {"op":"joined","id":n} / {"op":"left","id":n}   (to the host)
//                     {"op":"rpc","from":n,"method":"_x","data":"..."}
//                     {"op":"error","code":"room_unavailable"|"room_full"|"race_started"|"server_full"|...}
//                     {"op":"closed","reason":"host_left"|"kicked"}
//
// One Durable Object instance holds every room (like one Render server). It uses the
// WebSocket Hibernation API: room membership lives in each socket's attachment, so the
// object can sleep between messages without dropping players and rebuilds its tables
// when it wakes up.

import CONTRACT from "./rpc_contract.js";

export const ROOM_SIZE = 4;
export const MAX_ROOMS = 400;
export const MAX_SOCKETS = 1600;
export const MAX_MESSAGE = 24576;
export const MAX_DATA = 20000;
export const RATE_PER_SECOND = 150;  // racers send about 20-40 messages per second; the game caps itself at 80
export const HELLO_SECONDS = 20;      // sockets that never say create/join are closed after this
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_PATTERN = /^[A-Z0-9]{8}$/;
const RACE_START = "_begin_practice";
const RACE_END = "_client_return_to_shop";

export class RaceRelay {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.rooms = new Map();   // code -> {host, members: Map<id, socket>, racing, nextId}
    this.rate = new Map();    // socket -> {second, count}  (in memory only; resets after sleep)
    if (ctx.setWebSocketAutoResponse && typeof WebSocketRequestResponsePair !== "undefined") {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"op":"ping"}', '{"op":"pong"}'));
    }
    for (const socket of ctx.getWebSockets()) {
      const info = this.info(socket);
      if (!info || !info.code) continue;
      const room = this.room(info.code, true);
      room.members.set(info.id, socket);
      if (info.id === 1) {
        room.host = socket;
        room.racing = Boolean(info.racing);
        room.nextId = Math.max(room.nextId, info.nextId || 2);
      } else {
        room.nextId = Math.max(room.nextId, info.id + 1);
      }
    }
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("OOPS! RUN race relay", { status: 426 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    await this.accept(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async accept(server) {
    this.ctx.acceptWebSocket(server);
    if (this.ctx.getWebSockets().length > MAX_SOCKETS) {
      this.send(server, { op: "error", code: "server_full" });
      server.close(1013, "server_full");
      return;
    }
    server.serializeAttachment({ code: "", id: 0, opened: Date.now() });
    await this.scheduleSweep();
  }

  // Close sockets that connected but never joined a room (alarm survives hibernation).
  async scheduleSweep() {
    if (!this.ctx.storage || !this.ctx.storage.setAlarm) return;
    const current = await this.ctx.storage.getAlarm();
    if (current == null) await this.ctx.storage.setAlarm(Date.now() + HELLO_SECONDS * 1000);
  }

  async alarm() {
    const cutoff = Date.now() - HELLO_SECONDS * 1000;
    let waiting = false;
    for (const socket of this.ctx.getWebSockets()) {
      const info = this.info(socket);
      if (info && !info.code) {
        if ((info.opened || 0) <= cutoff) {
          try { socket.close(1008, "hello_timeout"); } catch {}
        } else {
          waiting = true;
        }
      }
    }
    if (waiting) await this.ctx.storage.setAlarm(Date.now() + HELLO_SECONDS * 1000);
  }

  // ---------------------------------------------------------------- helpers
  info(socket) {
    try { return socket.deserializeAttachment(); } catch { return null; }
  }

  room(code, create = false) {
    let room = this.rooms.get(code);
    if (!room && create) {
      room = { host: null, members: new Map(), racing: false, nextId: 2 };
      this.rooms.set(code, room);
    }
    return room;
  }

  send(socket, payload) {
    try { socket.send(JSON.stringify(payload)); return true; } catch { return false; }
  }

  saveHost(room, code) {
    if (room.host) room.host.serializeAttachment({ code, id: 1, racing: room.racing, nextId: room.nextId });
  }

  newCode() {
    for (let attempt = 0; attempt < 50; attempt++) {
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      let code = "";
      for (const b of bytes) code += CODE_LETTERS[b % CODE_LETTERS.length];
      if (!this.rooms.has(code)) return code;
    }
    return "";
  }

  limited(socket) {
    const now = Math.floor(Date.now() / 1000);
    const slot = this.rate.get(socket);
    if (!slot || slot.second !== now) {
      this.rate.set(socket, { second: now, count: 1 });
      return false;
    }
    slot.count += 1;
    return slot.count > RATE_PER_SECOND;
  }

  refuse(socket, code) {
    this.send(socket, { op: "error", code });
    try { socket.close(1008, code); } catch {}
  }

  // ---------------------------------------------------------------- events
  async webSocketMessage(socket, message) {
    if (typeof message !== "string" || message.length > MAX_MESSAGE) {
      return this.refuse(socket, "invalid_message");
    }
    if (this.limited(socket)) {
      return this.refuse(socket, "rate_limited");
    }
    let msg;
    try { msg = JSON.parse(message); } catch { return this.refuse(socket, "invalid_message"); }
    if (!msg || typeof msg !== "object" || Array.isArray(msg)) return this.refuse(socket, "invalid_message");
    const info = this.info(socket) || { code: "", id: 0 };
    const op = String(msg.op || "");
    if (op === "ping") return this.send(socket, { op: "pong" });
    if (!info.code) return this.hello(socket, msg, op);
    const room = this.rooms.get(info.code);
    if (!room || !room.members.has(info.id)) return this.refuse(socket, "room_unavailable");
    if (op === "rpc") return this.rpc(socket, info, room, msg);
    if (op === "kick") return this.kick(info, room, msg);
  }

  hello(socket, msg, op) {
    if ((op !== "create" && op !== "join") || msg.protocol !== 1) {
      return this.refuse(socket, "invalid_message");
    }
    if (op === "create") {
      if (this.rooms.size >= MAX_ROOMS) return this.refuse(socket, "server_full");
      const code = this.newCode();
      if (!code) return this.refuse(socket, "server_full");
      const room = this.room(code, true);
      room.host = socket;
      room.members.set(1, socket);
      this.saveHost(room, code);
      return this.send(socket, { op: "welcome", id: 1, code });
    }
    const code = String(msg.code || "").trim().toUpperCase();
    const room = CODE_PATTERN.test(code) ? this.rooms.get(code) : null;
    if (!room || !room.host) return this.refuse(socket, "room_unavailable");
    if (room.racing) return this.refuse(socket, "race_started");
    if (room.members.size >= ROOM_SIZE) return this.refuse(socket, "room_full");
    const id = room.nextId++;
    room.members.set(id, socket);
    socket.serializeAttachment({ code, id });
    this.saveHost(room, code);
    this.send(socket, { op: "welcome", id, code });
    this.send(room.host, { op: "joined", id });
  }

  rpc(socket, info, room, msg) {
    const method = String(msg.method || "");
    const data = msg.data;
    if (!Object.prototype.hasOwnProperty.call(CONTRACT, method) || typeof data !== "string" || data.length > MAX_DATA) {
      return;   // silently drop, like the game clients do
    }
    const authority = CONTRACT[method] === "authority";
    if (info.id === 1) {
      if (!authority) return;
      if (method === RACE_START && !room.racing) { room.racing = true; this.saveHost(room, this.codeOf(room)); }
      if (method === RACE_END && room.racing) { room.racing = false; this.saveHost(room, this.codeOf(room)); }
      const packet = JSON.stringify({ op: "rpc", from: 1, method, data });
      const to = Number(msg.to) || 0;
      for (const [id, member] of room.members) {
        if (id === 1 || (to !== 0 && id !== to)) continue;
        try { member.send(packet); } catch {}
      }
    } else {
      if (authority) return;   // only the host may send authority calls
      this.send(room.host, { op: "rpc", from: info.id, method, data });
    }
  }

  kick(info, room, msg) {
    if (info.id !== 1) return;
    const id = Number(msg.id);
    if (id === 1 || !room.members.has(id)) return;
    const target = room.members.get(id);
    room.members.delete(id);
    this.send(target, { op: "closed", reason: "kicked" });
    try { target.serializeAttachment({ code: "", id: 0 }); target.close(1000, "kicked"); } catch {}
    this.send(room.host, { op: "left", id });
  }

  codeOf(room) {
    for (const [code, value] of this.rooms) if (value === room) return code;
    return "";
  }

  leave(socket) {
    this.rate.delete(socket);
    const info = this.info(socket);
    if (!info || !info.code) return;
    const room = this.rooms.get(info.code);
    if (!room || room.members.get(info.id) !== socket) return;
    room.members.delete(info.id);
    if (info.id === 1) {
      // The room closes with its host, as the lobby text tells players.
      for (const member of room.members.values()) {
        this.send(member, { op: "closed", reason: "host_left" });
        try { member.serializeAttachment({ code: "", id: 0 }); member.close(1000, "host_left"); } catch {}
      }
      this.rooms.delete(info.code);
    } else {
      this.send(room.host, { op: "left", id: info.id });
    }
  }

  async webSocketClose(socket, code, reason, wasClean) {
    this.leave(socket);
    try { socket.close(code === 1005 || code === 1006 ? 1000 : code, "bye"); } catch {}
  }

  async webSocketError(socket) {
    this.leave(socket);
  }
}
