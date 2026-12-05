import { useEffect, useRef, useState } from "react";
// @ts-ignore
import { QUESTIONS, TAX_YEAR, buildPlan, formatDate, questionTitle, visibleOptions, walk } from "../../shared/plan.js";
// @ts-ignore
import { DISCLAIMER, buildIcs, datedTasks, emailSubject, googleCalendarUrl } from "../../shared/export.js";
import { GOOGLE_BOOKING_URL } from "../app/lib/booking";
// @ts-ignore
import logoImg from "../imports/arma.png";

const STORAGE = "armanak-pruvodce";

type Answers = Record<string, any>;

function load(): { raw: Answers; step: number } {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORAGE) || "");
    if (s && typeof s.step === "number" && s.raw) return s;
  } catch {
    /* nic uloženého */
  }
  return { raw: {}, step: -1 };
}

export function GuideApp() {
  const [state, setState] = useState(load);
  const { raw } = state;
  const { answers, path, next } = walk(raw);
  const step = Math.min(state.step, path.length);
  const heading = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE, JSON.stringify(state));
    } catch {
      /* soukromý režim */
    }
  }, [state]);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus();
  }, [step]);

  const go = (s: number) => setState((p) => ({ ...p, step: s }));
  const restart = () => setState({ raw: {}, step: -1 });
  const answer = (id: string, value: unknown) => setState({ raw: { ...raw, [id]: value }, step: step + 1 });

  const question = step < 0 ? null : step < path.length ? QUESTIONS.find((q: any) => q.id === path[step]) : next;

  return (
    <div className="g-wrap">
      <header className="g-noprint" style={{ background: "#fff", borderBottom: "1px solid var(--armanak-border)" }}>
        <div className="g-main" style={{ paddingTop: 12, paddingBottom: 12, display: "flex", alignItems: "center", gap: 12 }}>
          <img src={logoImg} alt="" width={36} height={36} />
          <div>
            <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 800 }}>ARMANAK</div>
            <div className="g-muted g-small">Daňový průvodce {TAX_YEAR}</div>
          </div>
        </div>
      </header>

      <main className="g-main" ref={heading} tabIndex={-1} style={{ outline: "none" }}>
        {step < 0 && <Intro onStart={() => go(0)} hasProgress={path.length > 0} onRestart={restart} />}
        {question && (
          <Question
            key={question.id}
            question={question}
            answers={answers}
            value={raw[question.id]}
            number={step + 1}
            total={estimateTotal(raw)}
            onAnswer={(v) => answer(question.id, v)}
            onBack={() => go(step - 1)}
          />
        )}
        {step >= 0 && !question && <Result raw={raw} onBack={() => go(path.length - 1)} onRestart={restart} />}
        <p className="g-muted g-small" style={{ textAlign: "center", marginTop: 24 }}>{DISCLAIMER}</p>
      </main>
    </div>
  );
}

/** Odhad počtu otázek: zodpovězené plus ty, které se podle dosavadních odpovědí ještě ukážou. */
function estimateTotal(raw: Answers) {
  const { answers, path, next } = walk(raw);
  if (!next) return path.length;
  const rest = QUESTIONS.slice(QUESTIONS.indexOf(next)).filter((q: any) => !q.when || q.when(answers)).length;
  return path.length + Math.max(rest, answers.main ? 1 : 8);
}

function Intro({ onStart, hasProgress, onRestart }: { onStart: () => void; hasProgress: boolean; onRestart: () => void }) {
  return (
    <div className="g-card" style={{ textAlign: "center", padding: "48px 24px" }}>
      <h1 style={{ fontSize: "clamp(1.8rem, 6vw, 2.6rem)" }}>Co a kdy musíte udělat s daněmi?</h1>
      <p className="g-muted" style={{ maxWidth: 520, margin: "16px auto 28px", lineHeight: 1.6 }}>
        Odpovězte na pár otázek. Na konci dostanete svůj osobní plán s termíny, který si můžete poslat e-mailem a přidat do Google Kalendáře. Zabere to asi 3 minuty.
      </p>
      <button className="g-btn g-btn-primary" onClick={onStart}>{hasProgress ? "Pokračovat" : "Začít"}</button>
      {hasProgress && (
        <div style={{ marginTop: 12 }}>
          <button className="g-btn" onClick={onRestart}>Začít znovu</button>
        </div>
      )}
    </div>
  );
}

function Question({ question, answers, value, number, total, onAnswer, onBack }: {
  question: any; answers: Answers; value: any; number: number; total: number;
  onAnswer: (v: unknown) => void; onBack: () => void;
}) {
  const [multi, setMulti] = useState<string[]>(Array.isArray(value) ? value : []);
  const [date, setDate] = useState<string>(typeof value === "string" && question.type === "date" ? value : "");
  const options = visibleOptions(question, answers);

  const toggle = (o: any) =>
    setMulti((list) => {
      if (list.includes(o.v)) return list.filter((v) => v !== o.v);
      if (o.exclusive) return [o.v];
      const clashes = (v: string) => {
        const other: any = options.find((x: any) => x.v === v);
        return !other || other.exclusive || o.excludes?.includes(v) || other.excludes?.includes(o.v);
      };
      return [...list.filter((v) => !clashes(v)), o.v];
    });

  const dateOk = date >= (question.min || "") && date <= (question.max || "9999");

  return (
    <>
      <div className="g-progress" role="progressbar" aria-valuenow={number} aria-valuemin={1} aria-valuemax={total}>
        <div style={{ width: `${Math.round(((number - 1) / total) * 100)}%` }} />
      </div>
      <div className="g-card">
        <div className="g-muted g-small">Otázka {number}</div>
        <h2 style={{ fontSize: "1.45rem", margin: "6px 0 8px" }}>{questionTitle(question, answers)}</h2>
        {question.help && <p className="g-muted g-small" style={{ lineHeight: 1.6, margin: "0 0 8px" }}>{question.help}</p>}

        {question.type === "single" &&
          options.map((o: any) => (
            <button key={o.v} className="g-option" aria-pressed={value === o.v} onClick={() => onAnswer(o.v)}>
              <span className="g-mark">✓</span>
              <span>
                <span style={{ fontWeight: 600 }}>{o.label}</span>
                {o.hint && <span className="g-muted g-small" style={{ display: "block" }}>{o.hint}</span>}
              </span>
            </button>
          ))}

        {question.type === "multi" &&
          options.map((o: any) => (
            <button key={o.v} className="g-option" aria-pressed={multi.includes(o.v)} onClick={() => toggle(o)}>
              <span className="g-mark g-mark-box">✓</span>
              <span>
                <span style={{ fontWeight: 600 }}>{o.label}</span>
                {o.hint && <span className="g-muted g-small" style={{ display: "block" }}>{o.hint}</span>}
              </span>
            </button>
          ))}

        {question.type === "date" && (
          <input className="g-input" type="date" aria-label={questionTitle(question, answers)} min={question.min} max={question.max} value={date} onChange={(e) => setDate(e.target.value)} />
        )}

        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 22 }}>
          <button className="g-btn" onClick={onBack}>← Zpět</button>
          {question.type === "multi" && (
            <button className="g-btn g-btn-primary" disabled={!multi.length} onClick={() => onAnswer(multi)}>Pokračovat →</button>
          )}
          {question.type === "date" && (
            <button className="g-btn g-btn-primary" disabled={!date || !dateOk} onClick={() => onAnswer(date)}>Pokračovat →</button>
          )}
          {question.type === "single" && value !== undefined && options.some((o: any) => o.v === value) && (
            <button className="g-btn g-btn-primary" onClick={() => onAnswer(value)}>Pokračovat →</button>
          )}
        </div>
      </div>
    </>
  );
}

function downloadIcs(plan: any) {
  const url = URL.createObjectURL(new Blob([buildIcs(datedTasks(plan))], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "armanak-terminy.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const when = (t: any) => (!t.date ? "Ihned" : t.recur ? `Od ${formatDate(t.date)}, každý měsíc` : formatDate(t.date));

function Result({ raw, onBack, onRestart }: { raw: Answers; onBack: () => void; onRestart: () => void }) {
  const plan = buildPlan(raw);
  const events = datedTasks(plan);

  return (
    <>
      <div className="g-card" style={{ background: "linear-gradient(135deg, var(--armanak-brand-blue), var(--armanak-brand-cyan))", color: "#fff", border: "none" }}>
        <div className="g-small" style={{ opacity: 0.85 }}>Váš plán za rok {TAX_YEAR}</div>
        <h1 style={{ fontSize: "clamp(1.5rem, 5vw, 2.1rem)", margin: "8px 0 10px" }}>{plan.verdict.title}</h1>
        <p style={{ margin: 0, lineHeight: 1.6 }}>{plan.verdict.text}</p>
        {plan.verdict.reasons.length > 0 && (
          <ul className="g-list">{plan.verdict.reasons.map((r: string) => <li key={r}>{r}</li>)}</ul>
        )}
      </div>

      <EmailBox plan={plan} raw={raw} />

      <section className="g-card">
        <h2 style={{ fontSize: "1.3rem", marginBottom: 12 }}>Co a kdy udělat</h2>
        {events.length > 0 && (
          <div className="g-noprint" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <button className="g-btn g-btn-primary" onClick={() => downloadIcs(plan)}>Stáhnout všechny termíny (.ics)</button>
            <button className="g-btn" onClick={() => window.print()}>Vytisknout / PDF</button>
          </div>
        )}
        {plan.tasks.length === 0 && <p className="g-muted">Podle odpovědí vás nečeká žádný konkrétní termín.</p>}
        {plan.tasks.map((t: any) => (
          <div className="g-task" key={t.id}>
            <div className="g-date">
              {when(t)}
              {t.past && <span className="g-badge">už uplynulo</span>}
              {t.critical && !t.past && <span className="g-badge">důležité</span>}
            </div>
            <h3 style={{ fontSize: "1.05rem", margin: "4px 0 6px" }}>{t.title}</h3>
            <p className="g-muted" style={{ margin: 0, lineHeight: 1.6, fontSize: "0.93rem" }}>{t.desc}</p>
            {t.date && !t.past && (
              <a className="g-btn g-btn-mini g-noprint" style={{ marginTop: 10 }} href={googleCalendarUrl(t)} target="_blank" rel="noopener noreferrer">
                + Přidat do Google Kalendáře
              </a>
            )}
          </div>
        ))}
        {events.length > 0 && (
          <p className="g-muted g-small g-noprint" style={{ marginBottom: 0, lineHeight: 1.6 }}>
            Všechny termíny najednou: stáhněte soubor .ics a v Google Kalendáři na počítači zvolte Nastavení → Import a export.
          </p>
        )}
      </section>

      <List title="Pozor" items={plan.warnings} className="g-card g-warn" />
      <List title="Jak na to výhodně" items={plan.tips} />
      <List title="Doklady, které si připravte" items={plan.docs} />

      <details className="g-card g-noprint">
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>Vaše odpovědi</summary>
        {plan.summary.map((s: any) => (
          <p key={s.question} className="g-small" style={{ lineHeight: 1.5 }}>
            <span className="g-muted">{s.question}</span><br />{s.answer}
          </p>
        ))}
      </details>

      <div className="g-card g-noprint" style={{ textAlign: "center" }}>
        <h2 style={{ fontSize: "1.25rem" }}>Nejste si jistí?</h2>
        <p className="g-muted" style={{ margin: "8px 0 16px" }}>Bezplatná 30minutová konzultace, online nebo v Brně.</p>
        <a className="g-btn g-btn-primary" href={GOOGLE_BOOKING_URL} target="_blank" rel="noopener noreferrer">Rezervovat konzultaci</a>
      </div>

      <div className="g-noprint" style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <button className="g-btn" onClick={onBack}>← Upravit odpovědi</button>
        <button className="g-btn" onClick={onRestart}>Začít znovu</button>
      </div>
    </>
  );
}

function List({ title, items, className = "g-card" }: { title: string; items: string[]; className?: string }) {
  if (!items.length) return null;
  return (
    <section className={className}>
      <h2 style={{ fontSize: "1.2rem" }}>{title}</h2>
      <ul className="g-list" style={{ lineHeight: 1.6 }}>{items.map((x) => <li key={x}>{x}</li>)}</ul>
    </section>
  );
}

function mailtoLink(plan: any, email: string) {
  const lines = [plan.verdict.title, "", ...plan.tasks.filter((t: any) => !t.past).map((t: any) => `${when(t)} – ${t.title}`)];
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(emailSubject(plan))}&body=${encodeURIComponent(lines.join("\r\n"))}`;
}

const ERRORS: Record<string, string> = {
  email: "Zkontrolujte prosím e-mailovou adresu.",
  rate: "Na tuto adresu už bylo odesláno několik zpráv. Zkuste to za hodinu.",
};

function EmailBox({ plan, raw }: { plan: any; raw: Answers }) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "fallback">("idle");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      const r = await fetch("/api/send-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, consent, website, answers: walk(raw).answers }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) return setStatus("sent");
      if (ERRORS[data.error]) {
        setError(ERRORS[data.error]);
        return setStatus("idle");
      }
      setStatus("fallback");
    } catch {
      setStatus("fallback");
    }
  };

  return (
    <section className="g-card g-noprint">
      <h2 style={{ fontSize: "1.3rem" }}>Poslat plán na e-mail</h2>
      {status === "sent" ? (
        <p role="status" style={{ color: "#047857", lineHeight: 1.6 }}>
          Odesláno na {email}. V e-mailu najdete postup, tlačítka do Google Kalendáře a přílohu se všemi termíny. Pokud nedorazí, podívejte se do spamu.
        </p>
      ) : (
        <form onSubmit={submit}>
          <p className="g-muted g-small" style={{ lineHeight: 1.6, margin: "8px 0 14px" }}>Pošleme vám, co a kdy udělat, včetně odkazů a souboru do kalendáře.</p>
          <input className="g-input" type="email" required placeholder="vas@email.cz" aria-label="Váš e-mail" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
          <label className="g-small g-muted" style={{ display: "flex", gap: 10, margin: "14px 0", lineHeight: 1.5 }}>
            <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>Souhlasím s použitím své e-mailové adresy k zaslání tohoto plánu. K odeslání se využívá externí e-mailová služba.</span>
          </label>
          <button className="g-btn g-btn-primary" type="submit" disabled={status === "sending"}>{status === "sending" ? "Odesílám…" : "Poslat plán"}</button>
          {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
          {status === "fallback" && (
            <div role="alert" style={{ marginTop: 14 }}>
              <p style={{ color: "#b45309", lineHeight: 1.6, margin: "0 0 12px" }}>Automatické odeslání se teď nepodařilo. Plán si můžete poslat z vlastního e-mailu a termíny stáhnout jako soubor do kalendáře.</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <a className="g-btn" href={mailtoLink(plan, email)}>Otevřít v mém e-mailu</a>
                {datedTasks(plan).length > 0 && <button type="button" className="g-btn" onClick={() => downloadIcs(plan)}>Stáhnout .ics</button>}
              </div>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
