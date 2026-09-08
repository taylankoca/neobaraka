import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_ORIGIN = process.env.API_ORIGIN || "https://api.neobaraka.com";

async function proxyApi(req: express.Request, res: express.Response) {
  try {
    const url = API_ORIGIN + req.originalUrl;
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (value == null) continue;
      const lk = key.toLowerCase();
      if (["host", "connection", "content-length", "accept-encoding"].includes(lk)) continue;
      headers[key] = Array.isArray(value) ? value.join(",") : String(value);
    }

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const bodyBuf = Buffer.concat(chunks);
    const method = (req.method || "GET").toUpperCase();

    const init: RequestInit = { method, headers };
    if (!["GET", "HEAD"].includes(method)) {
      init.body = bodyBuf;
    }

    const upstream = await fetch(url, init);
    res.status(upstream.status);
    upstream.headers.forEach((v, k) => {
      if (["content-encoding", "transfer-encoding", "content-length"].includes(k)) return;
      res.setHeader(k, v);
    });
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (error) {
    console.error("API proxy failed", error);
    res.status(502).json({ error: "API proxy failed", code: "bad_gateway" });
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api", proxyApi);

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
