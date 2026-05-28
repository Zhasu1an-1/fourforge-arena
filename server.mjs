import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = new URL(".", import.meta.url).pathname;
const port = Number(process.env.PORT || 4173);
const rooms = new Map();

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const requested = url.pathname === "/" ? "/index.html" : url.pathname;
    const filePath = normalize(join(root, requested));
    if (!filePath.startsWith(root)) throw new Error("Invalid path");
    const data = await readFile(filePath);
    res.writeHead(200, { "Content-Type": types[extname(filePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    const data = await readFile(join(root, "index.html"));
    res.writeHead(200, { "Content-Type": types[".html"] });
    res.end(data);
  }
});

server.on("upgrade", (req, socket) => {
  if (req.url !== "/ws" || req.headers.upgrade?.toLowerCase() !== "websocket") {
    socket.destroy();
    return;
  }

  const accept = createHash("sha1")
    .update(`${req.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest("base64");

  socket.write([
    "HTTP/1.1 101 Switching Protocols",
    "Upgrade: websocket",
    "Connection: Upgrade",
    `Sec-WebSocket-Accept: ${accept}`,
    "",
    ""
  ].join("\r\n"));

  const client = { socket, roomId: null, side: null, name: "Player" };
  socket.on("data", chunk => handleFrame(client, chunk));
  socket.on("close", () => leaveRoom(client));
  socket.on("error", () => leaveRoom(client));
});

function handleFrame(client, chunk) {
  const message = decodeFrame(chunk);
  if (!message) return;
  try {
    const data = JSON.parse(message);
    if (data.type === "join") joinRoom(client, data);
    if (data.type === "move") relay(client, data);
    if (data.type === "reset") relay(client, data);
  } catch {
    send(client, { type: "error", message: "Invalid message" });
  }
}

function joinRoom(client, data) {
  leaveRoom(client);
  const roomId = String(data.roomId || "").replace(/[^A-Z0-9]/gi, "").slice(0, 10).toUpperCase();
  if (!roomId) {
    send(client, { type: "error", message: "Room id is required" });
    return;
  }

  const room = rooms.get(roomId) || { clients: new Set(), nextSide: 1 };
  rooms.set(roomId, room);
  client.roomId = roomId;
  client.name = String(data.name || "Player").slice(0, 20);
  client.side = pickSide(room);
  room.clients.add(client);

  send(client, {
    type: "joined",
    roomId,
    side: client.side,
    players: room.clients.size
  });
  broadcast(room, {
    type: "peer",
    players: room.clients.size,
    message: `${client.name} joined room ${roomId}`
  }, client);
}

function pickSide(room) {
  const used = [...room.clients].map(client => client.side);
  if (!used.includes(1)) return 1;
  if (!used.includes(2)) return 2;
  room.nextSide = room.nextSide === 1 ? 2 : 1;
  return room.nextSide;
}

function relay(client, data) {
  const room = rooms.get(client.roomId);
  if (!room) return;
  broadcast(room, { ...data, side: client.side, name: client.name }, client);
}

function broadcast(room, data, except = null) {
  for (const client of room.clients) {
    if (client !== except) send(client, data);
  }
}

function leaveRoom(client) {
  if (!client.roomId) return;
  const room = rooms.get(client.roomId);
  if (room) {
    room.clients.delete(client);
    broadcast(room, { type: "peer", players: room.clients.size, message: `${client.name} left` }, client);
    if (room.clients.size === 0) rooms.delete(client.roomId);
  }
  client.roomId = null;
}

function send(client, data) {
  if (client.socket.destroyed) return;
  client.socket.write(encodeFrame(JSON.stringify(data)));
}

function decodeFrame(buffer) {
  const second = buffer[1];
  const masked = (second & 0x80) === 0x80;
  let length = second & 0x7f;
  let offset = 2;
  if (length === 126) {
    length = buffer.readUInt16BE(offset);
    offset += 2;
  } else if (length === 127) {
    length = Number(buffer.readBigUInt64BE(offset));
    offset += 8;
  }
  const mask = masked ? buffer.subarray(offset, offset + 4) : null;
  offset += masked ? 4 : 0;
  const payload = buffer.subarray(offset, offset + length);
  if (!masked) return payload.toString("utf8");
  return Buffer.from(payload.map((byte, index) => byte ^ mask[index % 4])).toString("utf8");
}

function encodeFrame(message) {
  const payload = Buffer.from(message);
  if (payload.length < 126) return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
  const header = Buffer.alloc(4);
  header[0] = 0x81;
  header[1] = 126;
  header.writeUInt16BE(payload.length, 2);
  return Buffer.concat([header, payload]);
}

server.on("error", error => {
  console.error(`Could not start server on port ${port}: ${error.message}`);
  console.error("Try another port: PORT=4300 npm run dev");
  process.exit(1);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`FourForge Arena running at http://127.0.0.1:${port}`);
  console.log("Open this URL on the same Wi-Fi from another device using your computer IP.");
});
