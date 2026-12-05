import express from "express";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_ORIGIN = process.env.API_ORIGIN || "https://api.neobaraka.com";
const EDGE_SECRET = (process.env.NEOBARAKA_EDGE_SECRET || "").trim();
const DEFAULT_DESCRIPTION = "ODTÜ'nün sözlüğü. Başlık aç, entry gir.";

function clientIp(req: express.Request): string {
  const cf = String(req.headers["cf-connecting-ip"] || "").trim();
  if (cf) return cf.split(",")[0].trim();
  const xff = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  if (xff) return xff;
  return req.ip || req.socket.remoteAddress || "";
}

function edgeHeaders(req: express.Request): Record<string, string> {
  if (!EDGE_SECRET) return {};
  return {
    "X-Neobaraka-Edge-Secret": EDGE_SECRET,
    "X-Neobaraka-Client-Ip": clientIp(req),
  };
}

function publishedFile(...parts: string[]): string {
  const fromPublic = path.join(process.cwd(), "public", ...parts);
  if (fs.existsSync(fromPublic)) return fromPublic;
  return path.join(process.cwd(), "dist", ...parts);
}

function inlineBuiltCss(html: string, distPath: string): string {
  return html.replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/gi, (tag) => {
    const href = tag.match(/\bhref="([^"]+\.css)"/i)?.[1];
    if (!href || /^https?:/i.test(href)) return tag;
    const rel = href.startsWith("/") ? href.slice(1) : href;
    try {
      const raw = fs.readFileSync(path.join(distPath, rel), "utf8");
      const imports: string[] = [];
      const css = raw
        .replace(/@import\s+[^;]+;/g, (rule) => {
          imports.push(rule);
          return "";
        })
        .replace(/<\/style/gi, "<\\/style");
      return `<style>${imports.join("")}${css}</style>`;
    } catch {
      return tag;
    }
  });
}

function isAssetPath(pathname: string): boolean {
  return pathname.startsWith("/assets/") || /\.(?:js|css|png|jpe?g|gif|webp|svg|ico|woff2?|map|txt|xml)$/i.test(pathname);
}

function rememberPageView(req: express.Request, res: express.Response) {
  const started = new Date();
  const ip = clientIp(req);
  res.on("finish", () => {
    const pathname = (req.path || "/").split("?")[0];
    if (pathname === "/health" || pathname.startsWith("/api") || isAssetPath(pathname)) return;
    const body = JSON.stringify({
      source_ip: ip,
      dest_port: 443,
      method: req.method || "GET",
      path: pathname,
      status_code: res.statusCode,
      started_at: started.toISOString(),
      finished_at: new Date().toISOString(),
      bytes_in: Number(req.headers["content-length"] || 0) || null,
      bytes_out: Number(res.getHeader("content-length") || 0) || null,
    });
    fetch(API_ORIGIN + "/api/v1/internal/traffic", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "CF-Connecting-IP": ip,
        ...edgeHeaders(req),
      },
      body,
      signal: AbortSignal.timeout(2500),
    }).catch(() => {});
  });
}

function siteUrl(): string {
  const raw = (process.env.APP_URL || "").trim();
  if (!raw || raw.includes("MY_APP") || !/^https?:\/\//i.test(raw)) {
    return "https://neobaraka.com";
  }
  return raw.replace(/\/$/, "");
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function clipText(value: string, max = 200): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function stripEntryText(value: string): string {
  return clipText(
    String(value || "")
      .replace(/\\\[([\s\S]+?)\\\]/g, " $1 ")
      .replace(/\$\$([\s\S]+?)\$\$/g, " $1 ")
      .replace(/\\\(([\s\S]+?)\\\)/g, " $1 ")
      .replace(/\$([^$\n]+?)\$/g, " $1 ")
      .replace(/\(ek:\s*\d+\)/gi, " ")
      .replace(/\(bkz:\s*\*?([^)]+)\)/gi, "$1")
      .replace(/\(\*([^)]+)\)/g, "$1")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1")
      .replace(/https?:\/\/[^\s]+/g, " ")
      .replace(/`([^`]+)`/g, "$1"),
  );
}

function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

async function apiGet<T>(apiPath: string): Promise<T | null> {
  try {
    const res = await fetch(API_ORIGIN + apiPath, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

let homeBootCache: { at: number; json: string } | null = null;
let homeBootFlight: Promise<string | null> | null = null;

async function refreshHomeBoot(): Promise<string | null> {
  if (homeBootFlight) return homeBootFlight;
  homeBootFlight = (async () => {
    try {
      const list = await apiGet<{ items?: { id?: number; slug?: string }[]; total?: number }>("/api/v1/titles?page=1");
      const items = Array.isArray(list?.items) ? list.items : [];
      const first = items[0];
      if (!first || (!first.slug && !first.id)) return homeBootCache?.json ?? null;
      const key = first.slug || first.id;
      const title = await apiGet<Record<string, unknown>>(
        `/api/v1/titles/${encodeURIComponent(String(key))}?sort=old`,
      );
      if (!title || !title.id) return homeBootCache?.json ?? null;
      const json = JSON.stringify({
        titles: items,
        total: list?.total || items.length,
        title,
      }).replace(/</g, "\\u003c");
      homeBootCache = { at: Date.now(), json };
      return json;
    } catch {
      return homeBootCache?.json ?? null;
    } finally {
      homeBootFlight = null;
    }
  })();
  return homeBootFlight;
}

async function homeBootForHtml(): Promise<string | null> {
  if (homeBootCache && Date.now() - homeBootCache.at < 60_000) return homeBootCache.json;
  if (homeBootCache) refreshHomeBoot().catch(() => undefined);
  if (homeBootCache) return homeBootCache.json;
  return Promise.race([
    refreshHomeBoot(),
    new Promise<string | null>((resolve) => setTimeout(() => resolve(homeBootCache?.json ?? null), 700)),
  ]);
}

type SeoTags = {
  title: string;
  description: string;
  url: string;
  type: "website" | "article" | "profile";
  published?: string;
  robots?: string;
};

function isoDate(value: unknown): string {
  const text = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return "";
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString();
}

function seoBlock(tags: SeoTags): string {
  const origin = siteUrl();
  const image = `${origin}/og.png`;
  const title = escapeHtml(tags.title);
  const description = escapeHtml(clipText(tags.description || DEFAULT_DESCRIPTION));
  const url = escapeHtml(tags.url);
  const type = escapeHtml(tags.type);
  const robots = escapeHtml(tags.robots || "index,follow");
  const published = isoDate(tags.published);
  const lines = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:site_name" content="neobaraka" />`,
    `<meta property="og:locale" content="tr_TR" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:secure_url" content="${image}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${title}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:url" content="${url}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${title}" />`,
  ];
  if (published && tags.type === "article") {
    lines.push(`<meta property="article:published_time" content="${escapeHtml(published)}" />`);
  }
  const ldType = tags.type === "profile" ? "ProfilePage" : tags.type === "article" ? "Article" : "WebSite";
  const linked: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": ldType,
    name: tags.title,
    headline: tags.title,
    description: clipText(tags.description || DEFAULT_DESCRIPTION),
    url: tags.url,
    image,
    inLanguage: "tr",
    isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: "neobaraka", url: origin },
  };
  if (published) linked.datePublished = published;
  lines.push(`<script type="application/ld+json">${JSON.stringify(linked).replace(/</g, "\\u003c")}</script>`);
  return lines.join("\n    ");
}

function isPrivatePath(pathname: string): boolean {
  return /^\/(giris|kayit|mesajlar|bildirimler|profil|ayarlar|dogrula|sifre)(\/|$)/.test(pathname);
}

function defaultSeo(pathname = "/"): SeoTags {
  const origin = siteUrl();
  const robots = isPrivatePath(pathname) ? "noindex,nofollow" : "index,follow";
  if (pathname === "/sozlesme") {
    return {
      title: "kullanıcı sözleşmesi - neobaraka",
      description: "neobaraka kullanıcı sözleşmesi. kayıt için baştan sona okunur ve kabul edilir.",
      url: `${origin}/sozlesme`,
      type: "website",
      robots,
    };
  }
  return {
    title: "neobaraka",
    description: DEFAULT_DESCRIPTION,
    url: `${origin}${pathname === "/" ? "/" : pathname}`,
    type: "website",
    robots,
  };
}

async function seoForPath(pathname: string): Promise<SeoTags> {
  const origin = siteUrl();
  const fallback = defaultSeo(pathname);

  const titleMatch = pathname.match(/^\/baslik\/([^/]+)\/?$/);
  if (titleMatch) {
    const slug = decodeParam(titleMatch[1]);
    const data = await apiGet<{ title?: string; slug?: string; entries?: { content?: string; date?: string }[] }>(
      `/api/v1/titles/${encodeURIComponent(slug)}`,
    );
    const name = (data?.title || slug).trim();
    const first = data?.entries?.[0];
    const count = data?.entries?.length ?? 0;
    const description = first?.content
      ? stripEntryText(first.content)
      : count
        ? `${count} entry`
        : DEFAULT_DESCRIPTION;
    const key = data?.slug || slug;
    return {
      title: `${name} - neobaraka`,
      description,
      url: `${origin}/baslik/${encodeURIComponent(key)}`,
      type: "article",
      published: isoDate(first?.date),
      robots: "index,follow",
    };
  }

  const userMatch = pathname.match(/^\/yazar\/([^/]+)\/?$/);
  if (userMatch) {
    const username = decodeParam(userMatch[1]);
    const data = await apiGet<{
      username?: string;
      fullName?: string | null;
      dept?: string | null;
      gradYear?: string | null;
      bio?: string | null;
      entryCount?: number;
    }>(`/api/v1/users/${encodeURIComponent(username)}`);
    const handle = data?.username || username;
    const bits = [data?.fullName, data?.dept, data?.gradYear].filter(Boolean);
    const bio = (data?.bio || "").trim();
    const description = clipText(
      [bits.join(" · "), bio, data?.entryCount ? `${data.entryCount} entry` : ""]
        .filter(Boolean)
        .join(". ") || DEFAULT_DESCRIPTION,
    );
    return {
      title: `@${handle} - neobaraka`,
      description,
      url: `${origin}/yazar/${encodeURIComponent(handle)}`,
      type: "profile",
    };
  }

  const entryMatch = pathname.match(/^\/girdi\/(\d+)\/?$/);
  if (entryMatch) {
    const id = entryMatch[1];
    const data = await apiGet<{
      id?: number;
      content?: string;
      author?: string | null;
      title?: string | null;
      date?: string;
    }>(`/api/v1/entries/${id}`);
    const heading = (data?.title || `#${id}`).trim();
    const who = data?.author ? `@${data.author}` : "";
    const body = data?.content ? stripEntryText(data.content) : DEFAULT_DESCRIPTION;
    return {
      title: `${heading} #${id} - neobaraka`,
      description: clipText([who, body].filter(Boolean).join(" · ")),
      url: `${origin}/girdi/${id}`,
      type: "article",
      published: isoDate(data?.date),
      robots: "index,follow",
    };
  }

  return fallback;
}

let sitemapCache: { at: number; xml: string } | null = null;

async function buildSitemap(): Promise<string> {
  if (sitemapCache && Date.now() - sitemapCache.at < 5 * 60 * 1000) return sitemapCache.xml;
  const origin = siteUrl();
  const locs = [`${origin}/`, `${origin}/sozlesme`];
  let page = 1;
  let total = 1;
  let complete = true;
  while ((page - 1) * 20 < total && page <= 50) {
    const data = await apiGet<{ items?: { slug?: string; id?: number }[]; total?: number }>(
      `/api/v1/titles?page=${page}`,
    );
    if (!data) {
      complete = false;
      break;
    }
    total = Number(data.total || 0);
    const items = data.items || [];
    if (!items.length) break;
    const details = await Promise.all(items.map((item) => {
      const key = item.slug || String(item.id || "");
      if (!key) return Promise.resolve(null);
      return apiGet<{ slug?: string; entries?: { id?: number; author?: string | null }[] }>(
        `/api/v1/titles/${encodeURIComponent(key)}`,
      );
    }));
    details.forEach((detail, index) => {
      const key = items[index].slug || String(items[index].id || "");
      const slug = detail?.slug || key;
      if (slug) locs.push(`${origin}/baslik/${encodeURIComponent(slug)}`);
      for (const entry of detail?.entries || []) {
        if (entry.id) locs.push(`${origin}/girdi/${entry.id}`);
        if (entry.author) locs.push(`${origin}/yazar/${encodeURIComponent(entry.author)}`);
      }
    });
    page += 1;
  }
  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...locs.map((loc) => `  <url><loc>${escapeHtml(loc)}</loc></url>`),
    `</urlset>`,
    ``,
  ].join("\n");
  if (complete) sitemapCache = { at: Date.now(), xml };
  return xml;
}

function robotsTxt(): string {
  return [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${siteUrl()}/sitemap.xml`,
    "",
  ].join("\n");
}

function applySeo(html: string, tags: SeoTags): string {
  const block = `<!--seo-start-->\n    ${seoBlock(tags)}\n    <!--seo-end-->`;
  if (html.includes("<!--seo-start-->") && html.includes("<!--seo-end-->")) {
    return html.replace(/<!--seo-start-->[\s\S]*?<!--seo-end-->/, block);
  }
  return html.replace("<head>", `<head>\n    ${block}`);
}

async function proxyApi(req: express.Request, res: express.Response) {
  try {
    const url = API_ORIGIN + req.originalUrl;
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (value == null) continue;
      const lk = key.toLowerCase();
      if (["host", "connection", "content-length", "accept-encoding"].includes(lk)) continue;
      if (lk.startsWith("x-neobaraka-")) continue;
      headers[key] = Array.isArray(value) ? value.join(",") : String(value);
    }
    Object.assign(headers, edgeHeaders(req));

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

  app.use((req, res, next) => {
    rememberPageView(req, res);
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api", proxyApi);

  app.get("/sitemap.xml", async (_req, res) => {
    const xml = await buildSitemap();
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    res.send(xml);
  });

  app.get("/robots.txt", (_req, res) => {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    res.send(robotsTxt());
  });

  app.get("/llms.txt", (_req, res) => {
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.sendFile(publishedFile("llms.txt"));
  });

  app.get("/.well-known/ard.json", (_req, res) => {
    const body = fs.readFileSync(publishedFile(".well-known", "ard.json"), "utf8");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(body);
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    const indexPath = path.join(distPath, "index.html");
    app.use(express.static(distPath, {
      index: false,
      setHeaders(res, filePath) {
        const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
        res.setHeader(
          "Cache-Control",
          hashed ? "public, max-age=31536000, immutable" : "public, max-age=86400",
        );
      },
    }));
    app.get("*all", async (req, res) => {
      const tags = await seoForPath(req.path || "/");
      let html = fs.readFileSync(indexPath, "utf8");
      html = inlineBuiltCss(html, distPath);
      html = applySeo(html, tags);
      if ((req.path || "/") === "/") {
        const boot = await homeBootForHtml();
        if (boot) {
          html = html.replace("<!--nb-home-->", `<script type="application/json" id="nb-home">${boot}</script>`);
        }
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=60");
      res.send(html);
    });
    refreshHomeBoot().catch(() => undefined);
    setInterval(() => {
      refreshHomeBoot().catch(() => undefined);
    }, 60_000);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
