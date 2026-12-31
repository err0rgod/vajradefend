// VajraDefend contact API — a small, dependency-free Node HTTP service for Render.
// Accepts POST / with JSON { name, email, service, message, website } and sends
// the enquiry by email through Resend (https://resend.com).
//
// Environment variables:
//   RESEND_API_KEY  required  API key from https://resend.com/api-keys
//   TO_EMAIL        required  inbox that receives enquiries (comma-separated list allowed)
//   FROM_EMAIL      optional  verified sender, default "VajraDefend <onboarding@resend.dev>"
//   ALLOWED_ORIGIN  optional  comma-separated list of site origins, default "*"
//   RATE_LIMIT_MAX  optional  submissions allowed per IP per 10 minutes, default 8

import http from "node:http";

const PORT = Number(process.env.PORT) || 10000;
const RESEND_API_KEY = (process.env.RESEND_API_KEY || "").trim();
const TO_EMAIL = (process.env.TO_EMAIL || "").trim();
const FROM_EMAIL = (process.env.FROM_EMAIL || "VajraDefend <onboarding@resend.dev>").trim();
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGIN || "*")
  .split(",")
  .map((s) => s.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const RATE_LIMIT_MAX = Math.max(1, Number(process.env.RATE_LIMIT_MAX) || 8);
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 32 * 1024;

const hits = new Map();

function clientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    // Render's proxy appends the real client IP, so take the last entry.
    const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return req.socket.remoteAddress || "unknown";
}

function isRateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [key, stamps] of hits) {
      const fresh = stamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
      if (fresh.length) hits.set(key, fresh);
      else hits.delete(key);
    }
  }
  return false;
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  const headers = { Vary: "Origin" };
  if (origin && ALLOWED_ORIGINS.includes("*")) {
    headers["Access-Control-Allow-Origin"] = "*";
  } else if (origin && ALLOWED_ORIGINS.includes(origin.replace(/\/+$/, ""))) {
    headers["Access-Control-Allow-Origin"] = origin;
  } else if (!origin && ALLOWED_ORIGINS.includes("*")) {
    headers["Access-Control-Allow-Origin"] = "*";
  }
  return headers;
}

function send(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (tooLarge) reject(Object.assign(new Error("Payload too large."), { status: 413 }));
      else resolve(Buffer.concat(chunks).toString("utf8"));
    });
    req.on("error", reject);
  });
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function sendEmail({ name, email, service, message }) {
  const subject = `VajraDefend enquiry: ${service} - ${name}`.replace(/[\r\n]+/g, " ").slice(0, 190);
  const text = [
    "New enquiry from the VajraDefend website.",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Service: ${service}`,
    "",
    "Message:",
    message,
    "",
    "--",
    "Sent from the VajraDefend contact form. Reply directly to this email to answer.",
  ].join("\n");
  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#111;line-height:1.55;max-width:640px">
      <h2 style="margin:0 0 16px;color:#8a5a2b">New VajraDefend enquiry</h2>
      <p style="margin:0 0 6px"><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p style="margin:0 0 6px"><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p style="margin:0 0 16px"><strong>Service:</strong> ${escapeHtml(service)}</p>
      <div style="border-left:3px solid #e0b04a;padding:2px 0 2px 14px;white-space:pre-wrap">${escapeHtml(message)}</div>
      <p style="margin:20px 0 0;color:#666;font-size:13px">Sent from the VajraDefend contact form. Reply directly to this email to answer.</p>
    </div>`.trim();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: TO_EMAIL.split(",").map((s) => s.trim()).filter(Boolean),
      reply_to: email,
      subject,
      text,
      html,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    let detail = "";
    try {
      detail = await response.text();
    } catch {
      /* ignore */
    }
    throw new Error(`Resend responded ${response.status}: ${detail.slice(0, 500)}`);
  }
  return response.json().catch(() => ({}));
}

const server = http.createServer(async (req, res) => {
  const cors = corsHeaders(req);
  let url;
  try {
    url = new URL(req.url || "/", "http://localhost");
  } catch {
    send(res, 400, { ok: false, error: "Bad request." }, cors);
    return;
  }

  if (req.method === "OPTIONS") {
    if (req.headers.origin && !cors["Access-Control-Allow-Origin"]) {
      res.writeHead(403, cors);
      res.end();
      return;
    }
    res.writeHead(204, {
      ...cors,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    });
    res.end();
    return;
  }

  // Waking the service (GET / or /health) is also used by the site to warm the instance.
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
    send(
      res,
      200,
      { ok: true, service: "vajradefend-contact", configured: Boolean(RESEND_API_KEY && TO_EMAIL) },
      cors
    );
    return;
  }

  if (url.pathname !== "/" && url.pathname !== "/contact") {
    send(res, 404, { ok: false, error: "Not found." }, cors);
    return;
  }

  if (req.method !== "POST") {
    send(res, 405, { ok: false, error: "Method not allowed." }, { ...cors, Allow: "GET, POST, OPTIONS" });
    return;
  }

  if (req.headers.origin && !cors["Access-Control-Allow-Origin"]) {
    send(res, 403, { ok: false, error: "This origin is not allowed to use the contact form." }, cors);
    return;
  }

  let data;
  try {
    const raw = await readBody(req);
    data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("bad shape");
  } catch (err) {
    const status = err && err.status === 413 ? 413 : 400;
    send(
      res,
      status,
      { ok: false, error: status === 413 ? "Message is too large." : "Invalid request." },
      cors
    );
    return;
  }

  const str = (value) => (typeof value === "string" ? value.trim() : "");
  const name = str(data.name);
  const email = str(data.email);
  const service = str(data.service) || "General enquiry";
  const message = str(data.message);
  const honeypot = str(data.website);

  // Bots that fill the hidden "website" field get a harmless success response.
  if (honeypot) {
    send(res, 200, { ok: true }, cors);
    return;
  }

  if (!name || name.length > 200 || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    send(res, 400, { ok: false, error: "Please enter your name, a valid email and a message." }, cors);
    return;
  }
  if (!message || message.length > 5000 || service.length > 120) {
    send(res, 400, { ok: false, error: "Please enter your name, a valid email and a message." }, cors);
    return;
  }

  const ip = clientIp(req);
  if (isRateLimited(ip)) {
    send(
      res,
      429,
      { ok: false, error: "Too many messages from this connection. Please try again in a few minutes." },
      { ...cors, "Retry-After": "600" }
    );
    return;
  }

  if (!RESEND_API_KEY || !TO_EMAIL) {
    console.error("Contact API is missing RESEND_API_KEY or TO_EMAIL.");
    send(
      res,
      503,
      { ok: false, error: "The contact form is not connected yet. Please try again soon." },
      cors
    );
    return;
  }

  try {
    const result = await sendEmail({ name, email, service, message });
    console.log(`Enquiry from ${service} forwarded (${result && result.id ? result.id : "ok"}).`);
    send(res, 200, { ok: true }, cors);
  } catch (err) {
    console.error("Failed to send enquiry:", err && err.message ? err.message : err);
    send(
      res,
      502,
      { ok: false, error: "Could not send your message right now. Please try again in a few minutes." },
      cors
    );
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`VajraDefend contact API listening on port ${PORT}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
