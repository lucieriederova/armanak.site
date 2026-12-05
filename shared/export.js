// Výstupy plánu: odkazy do Google Kalendáře, soubor .ics a text/HTML e-mailu.
import { addDays, formatDate, STATE_AS_OF, TAX_YEAR } from "./plan.js";

const BOOKING = "https://www.armanakcz.com/";
const CONTACT = "armanakcz.info@gmail.com";
export const DISCLAIMER = `Orientační přehled podle vašich odpovědí, stav pravidel k ${STATE_AS_OF}. Nenahrazuje individuální daňové poradenství.`;

export const datedTasks = (plan) => plan.tasks.filter((t) => t.date && !t.past);

const compact = (iso) => iso.replaceAll("-", "");

export function googleCalendarUrl(t) {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `Daně: ${t.title}`,
    dates: `${compact(t.date)}/${compact(addDays(t.date, 1))}`,
    details: `${t.desc}\n\nARMANAK CZ – daňový průvodce`,
  });
  if (t.recur) p.set("recur", t.recur);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

const icsEscape = (s) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Řádky v .ics smí mít nejvýše 75 bajtů. */
function fold(line) {
  const enc = new TextEncoder();
  let out = "";
  let len = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (len + n > 73) {
      out += "\r\n ";
      len = 1;
    }
    out += ch;
    len += n;
  }
  return out;
}

export function buildIcs(tasks, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ARMANAK CZ//Danovy pruvodce//CS", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const t of tasks) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${t.id}-${t.date}@danovy-pruvodce.armanak`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(t.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(t.date, 1))}`,
    );
    if (t.recur) lines.push(t.recur);
    lines.push(
      `SUMMARY:${icsEscape("Daně: " + t.title)}`,
      `DESCRIPTION:${icsEscape(t.desc + "\n\nARMANAK CZ – daňový průvodce")}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsEscape(t.title)}`,
      "TRIGGER:-P3D",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

const when = (t) => (t.date ? (t.recur ? `Od ${formatDate(t.date)}, měsíčně` : formatDate(t.date)) : "Ihned");

export function emailSubject(plan) {
  return `Váš daňový plán za rok ${TAX_YEAR}: ${plan.verdict.title}`;
}

export function planText(plan, { links = true } = {}) {
  const L = [`VÁŠ DAŇOVÝ PLÁN ZA ROK ${TAX_YEAR}`, "", plan.verdict.title.toUpperCase(), plan.verdict.text];
  for (const r of plan.verdict.reasons) L.push(`- ${r}`);
  L.push("", "CO A KDY UDĚLAT");
  for (const t of plan.tasks) {
    L.push("", `${when(t)}${t.past ? " (už uplynulo)" : ""} – ${t.title}`, t.desc);
    if (links && t.date && !t.past) L.push(`Do Google Kalendáře: ${googleCalendarUrl(t)}`);
  }
  if (plan.warnings.length) L.push("", "POZOR", ...plan.warnings.map((x) => `- ${x}`));
  if (plan.tips.length) L.push("", "JAK NA TO VÝHODNĚ", ...plan.tips.map((x) => `- ${x}`));
  if (plan.docs.length) L.push("", "DOKLADY, KTERÉ SI PŘIPRAVTE", ...plan.docs.map((x) => `- ${x}`));
  L.push("", DISCLAIMER, `Bezplatná 30minutová konzultace: ${BOOKING} | ${CONTACT}`);
  return L.join("\n");
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function planHtml(plan) {
  const list = (title, items) =>
    items.length
      ? `<h2 style="font-size:18px;margin:28px 0 8px">${title}</h2><ul style="padding-left:20px;margin:0">${items.map((x) => `<li style="margin:6px 0">${esc(x)}</li>`).join("")}</ul>`
      : "";
  const tasks = plan.tasks
    .map(
      (t) => `<tr><td style="padding:14px 0;border-top:1px solid #e2e8f0">
<div style="font-size:13px;font-weight:bold;color:#2563c4">${esc(when(t))}${t.past ? " · už uplynulo" : ""}</div>
<div style="font-size:16px;font-weight:bold;margin:2px 0 4px">${esc(t.title)}</div>
<div style="color:#475569">${esc(t.desc)}</div>
${t.date && !t.past ? `<div style="margin-top:8px"><a href="${esc(googleCalendarUrl(t))}" style="display:inline-block;padding:8px 14px;border-radius:999px;background:#eff6ff;color:#2563c4;text-decoration:none;font-size:13px;font-weight:bold">+ Přidat do Google Kalendáře</a></div>` : ""}
</td></tr>`,
    )
    .join("");
  return `<!doctype html><html lang="cs"><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;line-height:1.55">
<div style="max-width:620px;margin:0 auto;padding:24px">
<div style="background:#2563c4;background:linear-gradient(135deg,#2563c4,#06b6d4);color:#ffffff;border-radius:16px;padding:24px">
<div style="font-weight:bold;letter-spacing:1px">ARMANAK</div>
<h1 style="font-size:22px;margin:8px 0 6px">${esc(plan.verdict.title)}</h1>
<div>${esc(plan.verdict.text)}</div></div>
<div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;margin-top:16px">
${list("Proč", plan.verdict.reasons)}
<h2 style="font-size:18px;margin:12px 0 4px">Co a kdy udělat</h2>
<p style="margin:0 0 8px;color:#475569;font-size:14px">Všechny termíny najednou: otevřete přiložený soubor <b>armanak-terminy.ics</b>, nebo ho v Google Kalendáři na počítači nahrajte přes Nastavení → Import.</p>
<table role="presentation" style="width:100%;border-collapse:collapse">${tasks}</table>
${list("Pozor", plan.warnings)}
${list("Jak na to výhodně", plan.tips)}
${list("Doklady, které si připravte", plan.docs)}
</div>
<div style="text-align:center;margin:24px 0"><a href="${BOOKING}" style="display:inline-block;background:#2563c4;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:999px">Bezplatná 30minutová konzultace</a></div>
<p style="font-size:12px;color:#64748b">${esc(DISCLAIMER)}<br>Tento e-mail jste dostali, protože o něj někdo na této adrese požádal v daňovém průvodci. Pokud jste to nebyli vy, ignorujte ho.</p>
</div></body></html>`;
}
