import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync, createReadStream } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(root, "public");
const dataDir = join(root, "data");
const statePath = join(dataDir, "state.json");
const port = Number(process.env.PORT || 8788);
const host = process.env.RENDER ? "0.0.0.0" : "127.0.0.1";

const users = [
  { id: 1, name: "Admin", username: "admin", password: process.env.ADMIN_PASSWORD || "arabella123", role: "admin" },
  { id: 2, name: "Viewer", username: "viewer", password: process.env.VIEWER_PASSWORD || "viewer123", role: "viewer" },
];
const sessions = new Map();

const json = (res, status, payload) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(payload));
};

async function bodyJson(req) {
  let body = "";
  for await (const chunk of req) body += chunk;
  return body ? JSON.parse(body) : {};
}

function publicUser(user) {
  if (!user) return null;
  return { id: user.id, name: user.name, username: user.username, role: user.role };
}

function authUser(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return sessions.get(token) || null;
}

async function readState() {
  try {
    return JSON.parse(await readFile(statePath, "utf8"));
  } catch {
    return { localStorage: {}, savedAt: null };
  }
}

async function saveState(payload) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(statePath, JSON.stringify({ localStorage: payload.localStorage || {}, savedAt: new Date().toISOString() }, null, 2));
}

function contentType(pathname) {
  return {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".png": "image/png",
  }[extname(pathname).toLowerCase()] || "application/octet-stream";
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requested = url.pathname === "/" ? "/latest.html" : url.pathname;
  const filePath = normalize(join(publicDir, requested));
  if (!filePath.startsWith(publicDir) || !existsSync(filePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "content-type": contentType(filePath), "cache-control": "no-store" });
  createReadStream(filePath).pipe(res);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === "POST" && url.pathname === "/api/login") {
      const { username, password } = await bodyJson(req);
      const user = users.find((item) => item.username === username && item.password === password);
      if (!user) return json(res, 401, { error: "invalid login" });
      const token = randomUUID();
      sessions.set(token, user);
      return json(res, 200, { token, user: publicUser(user), state: await readState() });
    }
    if (url.pathname === "/api/me") {
      const user = authUser(req);
      if (!user) return json(res, 401, { error: "unauthorized" });
      return json(res, 200, { user: publicUser(user) });
    }
    if (url.pathname === "/api/state" && req.method === "GET") {
      const user = authUser(req);
      if (!user) return json(res, 401, { error: "unauthorized" });
      return json(res, 200, await readState());
    }
    if (url.pathname === "/api/state" && req.method === "POST") {
      const user = authUser(req);
      if (!user) return json(res, 401, { error: "unauthorized" });
      if (user.role !== "admin") return json(res, 403, { error: "viewer cannot save" });
      await saveState(await bodyJson(req));
      return json(res, 200, { ok: true });
    }
    if (url.pathname === "/api/logout" && req.method === "POST") {
      const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      sessions.delete(token);
      return json(res, 200, { ok: true });
    }
    return serveStatic(req, res);
  } catch (error) {
    return json(res, 500, { error: error.message || "server error" });
  }
});

server.listen(port, host, () => {
  console.log(`Direction White Stage 2 app running on http://${host}:${port}`);
});
