// Serverová funkce (Vercel): pošle daňový plán e-mailem přes službu Resend.
// Obsah e-mailu se skládá jen na serveru z ověřených odpovědí, takže přes
// tuto adresu nelze rozesílat vlastní text.
//
// Proměnné prostředí:
//   RESEND_API_KEY  – klíč ze služby resend.com
//   MAIL_FROM       – odesílatel z ověřené domény, např. "ARMANAK <pruvodce@vasedomena.cz>"
//   MAIL_REPLY_TO   – (nepovinné) kam mají chodit odpovědi
import { buildPlan } from "../shared/plan.js";
import { buildIcs, datedTasks, emailSubject, planHtml, planText } from "../shared/export.js";

const HOUR = 60 * 60 * 1000;
const hits = new Map(); // jen v paměti jedné instance – základní brzda proti zneužití

function limited(key, max, now) {
  const recent = (hits.get(key) || []).filter((t) => now - t < HOUR);
  if (recent.length >= max) return true;
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!sameOrigin(req)) return res.status(403).json({ error: "origin" });

  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object") return res.status(400).json({ error: "body" });
  if (body.website) return res.status(200).json({ ok: true }); // past na roboty

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (email.length > 254 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i.test(email)) return res.status(400).json({ error: "email" });
  if (body.consent !== true) return res.status(400).json({ error: "consent" });

  const plan = buildPlan(body.answers);
  if (!plan) return res.status(400).json({ error: "answers" });

  const { RESEND_API_KEY, MAIL_FROM, MAIL_REPLY_TO } = process.env;
  if (!RESEND_API_KEY || !MAIL_FROM) return res.status(503).json({ error: "not_configured" });

  const now = Date.now();
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim();
  if (limited("ip:" + ip, 8, now) || limited("to:" + email.toLowerCase(), 3, now)) return res.status(429).json({ error: "rate" });

  const events = datedTasks(plan);
  const message = {
    from: MAIL_FROM,
    to: [email],
    reply_to: MAIL_REPLY_TO || "armanakcz.info@gmail.com",
    subject: emailSubject(plan),
    html: planHtml(plan),
    text: planText(plan),
  };
  if (events.length) {
    message.attachments = [{ filename: "armanak-terminy.ics", content: Buffer.from(buildIcs(events), "utf8").toString("base64") }];
  }

  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
    if (!r.ok) {
      console.error("resend error", r.status);
      return res.status(502).json({ error: "send" });
    }
  } catch (e) {
    console.error("resend unreachable", e?.name);
    return res.status(502).json({ error: "send" });
  }
  return res.status(200).json({ ok: true });
}
