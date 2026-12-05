# Skrytý daňový průvodce

Samostatná stránka s otázkami, osobním plánem, odesláním na e-mail a termíny do Google Kalendáře.
Hlavní web na ni nikde neodkazuje a má `noindex`.

## Adresa
`https://<doména>/<GUIDE_SLUG>` – hodnotu `GUIDE_SLUG` nezapisujte do repozitáře.
Bez nastaveného `GUIDE_SLUG` se průvodce do buildu vůbec nezahrne.

Není to zabezpečení heslem: kdo adresu dostane, může ji otevřít i poslat dál. Změnou `GUIDE_SLUG` a novým nasazením starou adresu zrušíte.

## Nastavení na Vercelu (Settings → Environment Variables)
| Proměnná | K čemu |
| --- | --- |
| `GUIDE_SLUG` | skrytá adresa (8–80 znaků a–z, 0–9, pomlčky) |
| `RESEND_API_KEY` | klíč ze služby resend.com |
| `MAIL_FROM` | odesílatel z domény ověřené v Resend, např. `ARMANAK <pruvodce@vasedomena.cz>` |
| `MAIL_REPLY_TO` | nepovinné, kam chodí odpovědi |

Po změně proměnných je potřeba web znovu nasadit.
Bez e-mailových proměnných průvodce funguje, jen místo automatického odeslání nabídne vlastní poštu a soubor `.ics`.

## Lokálně
Hodnoty patří do `.env.local` (vzor `.env.example`), pak `pnpm dev` a otevřít `http://localhost:5173/<GUIDE_SLUG>`.

## Úpravy obsahu
- otázky, rozhodování a termíny: `shared/plan.js` (platí pro zdaňovací období 2026)
- e-mail a kalendář: `shared/export.js`
- vzhled: `src/guide/`
- odesílání: `api/send-plan.js`
