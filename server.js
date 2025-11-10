// server.js
import http from "http";
import { WebSocketServer } from "ws";
import url from "url";

const server = http.createServer((req, res) => {
  res.writeHead(200, {"Content-Type":"text/plain"});
  res.end("WS relay online\n");
});

const wss = new WebSocketServer({ server });

/** Map of armId => { esp: ws|null, webs: Set<ws> } */
const rooms = new Map();

function getRoom(id) {
  if (!rooms.has(id)) rooms.set(id, { esp: null, webs: new Set() });
  return rooms.get(id);
}

wss.on("connection", (ws, req) => {
  const q = url.parse(req.url, true).query;
  const role = q.role || "web";
  const id   = (q.id || "arm1").toString();
  const token = q.token || "";

  const room = getRoom(id);

  if (role === "esp") {
    if (token !== "secret123") { ws.close(1008, "bad token"); return; }
    if (room.esp && room.esp.readyState === 1) room.esp.close(1000, "replaced");
    room.esp = ws;
    console.log(`[ESP] connected for ${id}`);

    ws.on("close", () => {
      if (room.esp === ws) room.esp = null;
      console.log(`[ESP] disconnected for ${id}`);
    });

  } else { // role === "web"
    room.webs.add(ws);
    console.log(`[WEB] viewer connected for ${id}`);

    ws.on("message", (buf) => {
      // Expect JSON like {cmd:"move", base:0..180, elbow:0..180}
      if (room.esp && room.esp.readyState === 1) {
        room.esp.send(buf);
      }
    });

    ws.on("close", () => {
      room.webs.delete(ws);
      console.log(`[WEB] viewer disconnected for ${id}`);
    });
  }
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => console.log(`WS relay listening on ${PORT}`));
