// Rozhodovací algoritmus daňového průvodce (zdaňovací období 2026, podává se v roce 2027).
// Stejný soubor používá prohlížeč i serverová funkce /api/send-plan.
// Při změně zákona upravte konstanty a lhůty zde.

export const TAX_YEAR = 2026;
export const STATE_AS_OF = "12/2026";

export const QUESTIONS = [
  {
    id: "main",
    type: "multi",
    title: "Co vás v roce 2026 vystihuje?",
    help: "Můžete vybrat více možností, třeba zaměstnání i podnikání.",
    options: [
      { v: "osvc", label: "Podnikám na IČO (OSVČ)", hint: "hlavní i vedlejší činnost", excludes: ["start"] },
      { v: "emp", label: "Jsem zaměstnanec", hint: "pracovní poměr, případně i dohody" },
      { v: "student", label: "Jsem student a mám brigády", hint: "DPP, DPČ, jedna nebo více" },
      { v: "start", label: "Chci začít podnikat", hint: "co musím nahlásit a do kdy", excludes: ["osvc"] },
      { v: "other", label: "Mám i jiné příjmy", hint: "nájem, investice, prodeje, platformy" },
    ],
  },
  {
    id: "pausal",
    type: "single",
    title: "Byli jste v roce 2026 v paušálním režimu (platili jste paušální daň)?",
    when: isOsvc,
    options: [
      { v: "yes", label: "Ano" },
      { v: "no", label: "Ne" },
    ],
  },
  {
    id: "pausalOk",
    type: "single",
    title: "Splnili jste v roce 2026 podmínky paušálního režimu?",
    help: "Hlídá se hlavně výše příjmů pro zvolené pásmo, plátcovství DPH, zaměstnání se zálohovou daní a jiné příjmy (§ 8–10) nad 50 000 Kč.",
    when: (a) => isOsvc(a) && a.pausal === "yes",
    options: [
      { v: "yes", label: "Ano, všechno sedí" },
      { v: "band", label: "Příjmy přesáhly moje pásmo, ale vejdu se do vyššího" },
      { v: "no", label: "Ne, některou podmínku jsem porušil/a" },
      { v: "unsure", label: "Nejsem si jistý/á" },
    ],
  },
  {
    id: "act",
    type: "single",
    title: "Je vaše podnikání hlavní, nebo vedlejší činnost?",
    when: (a) => isOsvc(a) && !inPausal(a),
    options: [
      { v: "main", label: "Hlavní", hint: "živí mě podnikání" },
      { v: "side_emp", label: "Vedlejší vedle zaměstnání" },
      { v: "side_other", label: "Vedlejší jako student, rodič na rodičovské nebo důchodce" },
    ],
  },
  {
    id: "started",
    type: "single",
    title: "Začali jste podnikat až v roce 2026?",
    when: (a) => isOsvc(a) && !inPausal(a),
    options: [
      { v: "yes", label: "Ano, v roce 2026" },
      { v: "no", label: "Ne, podnikám déle" },
    ],
  },
  {
    id: "income50",
    type: "single",
    title: "Byly vaše celkové zdanitelné příjmy za rok 2026 vyšší než 50 000 Kč?",
    help: "Myslí se příjmy před odečtením výdajů, bez osvobozených příjmů.",
    when: (a) => isOsvc(a) && !inPausal(a) && !needsSide20(a),
    options: [
      { v: "yes", label: "Ano, vyšší" },
      { v: "loss", label: "Mám daňovou ztrátu" },
      { v: "no", label: "Ne, do 50 000 Kč a bez ztráty" },
    ],
  },
  {
    id: "side20",
    type: "single",
    title: "Kolik dělaly vaše příjmy mimo zaměstnání (podnikání, nájem, investice…)?",
    help: "Počítají se příjmy, ne zisk. Osvobozené příjmy se nezapočítávají.",
    when: (a) => isOsvc(a) && !inPausal(a) && needsSide20(a),
    options: [
      { v: "yes", label: "Více než 20 000 Kč" },
      { v: "loss", label: "Mám daňovou ztrátu" },
      { v: "no", label: "Nejvýše 20 000 Kč a bez ztráty" },
    ],
  },
  {
    id: "jobs",
    type: "single",
    title: "Jak vypadalo vaše zaměstnání nebo brigády v roce 2026?",
    help: "Růžové prohlášení = „Prohlášení poplatníka k dani“. Srážková daň = 15 % stržených u malé dohody bez prohlášení.",
    when: (a) => isWorker(a) || (isOsvc(a) && !inPausal(a) && a.act === "side_emp"),
    options: [
      { v: "one_pink", label: "Jeden zaměstnavatel (nebo více po sobě), všude podepsané prohlášení" },
      { v: "only_wh", label: "Jen malé dohody bez prohlášení se sraženou 15% daní" },
      { v: "pink_plus_wh", label: "Práce s prohlášením a k tomu malé dohody se sraženou daní" },
      { v: "multi_adv", label: "Dva a více zaměstnavatelů současně, daň šla zálohově" },
      { v: "no_pink", label: "Někde zálohová daň bez podepsaného prohlášení" },
      { v: "unsure", label: "Nevím, jak se mi danilo" },
    ],
  },
  {
    id: "earn",
    type: "single",
    title: "Kolik jste za rok 2026 celkem vydělali hrubého?",
    when: (a) => isWorker(a) && !isOsvc(a) && ["only_wh", "pink_plus_wh"].includes(a.jobs),
    options: [
      { v: "low", label: "Nejvýše 205 600 Kč" },
      { v: "high", label: "Více než 205 600 Kč" },
      { v: "unsure", label: "Nevím přesně" },
    ],
  },
  {
    id: "extras",
    type: "multi",
    title: "Měli jste v roce 2026 i některé z těchto příjmů?",
    help: "Můžete vybrat více možností.",
    when: hasYear,
    options: [
      { v: "invest", label: "Investice: akcie, ETF, kryptoměny" },
      { v: "rent", label: "Pronájem bytu, domu, pokoje" },
      { v: "sale", label: "Prodej nemovitosti, auta nebo cennějších věcí" },
      { v: "platform", label: "Platformy: Airbnb, Vinted, YouTube, rozvoz apod." },
      { v: "foreigndiv", label: "Zahraniční dividendy nebo úroky" },
      { v: "none", label: "Nic z toho", exclusive: true },
    ],
  },
  {
    id: "invest",
    type: "single",
    title: "Jak to bylo s prodejem cenných papírů nebo krypta v roce 2026?",
    when: (a) => has(a.extras, "invest"),
    options: [
      { v: "none", label: "Nic jsem neprodal/a, jen držím" },
      { v: "small", label: "Prodeje za celý rok dohromady nejvýše 100 000 Kč" },
      { v: "long", label: "Prodával/a jsem jen to, co jsem držel/a déle než 3 roky" },
      { v: "short", label: "Prodeje nad 100 000 Kč a držené kratší dobu" },
    ],
  },
  {
    id: "extraSum",
    type: "single",
    title: (a) =>
      !isWorker(a)
        ? "Byly tyto zdanitelné příjmy za rok 2026 vyšší než 50 000 Kč?"
        : "Byly tyto zdanitelné příjmy mimo zaměstnání vyšší než 20 000 Kč?",
    help: "Osvobozené příjmy (např. prodej po splnění časového testu) a dividendy zdaněné už v Česku nepočítejte.",
    when: (a) => (isWorker(a) || picked(a, "other")) && !isOsvc(a) && hasTaxableExtras(a),
    options: [
      { v: "yes", label: "Ano, vyšší" },
      { v: "no", label: "Ne" },
      { v: "unsure", label: "Nevím, co se počítá" },
    ],
  },
  {
    id: "vat",
    type: "multi",
    title: "Týká se vás něco kolem DPH?",
    when: isOsvc,
    options: [
      { v: "over", label: "Obrat v roce 2026 přesáhl 2 000 000 Kč" },
      { v: "foreign", label: "Nakupuji služby ze zahraničí (reklama Meta/Google, software…)" },
      { v: "payer", label: "Už jsem plátce DPH" },
      { v: "none", label: "Nic z toho", exclusive: true },
    ],
  },
  {
    id: "pausal27",
    type: "single",
    title: "Chcete od roku 2027 vstoupit do paušálního režimu?",
    help: "Jedna měsíční platba za daň i pojistné, bez přiznání a přehledů. Neuplatníte ale slevy ani odpočty.",
    when: (a) => isOsvc(a) && !inPausal(a),
    options: [
      { v: "yes", label: "Ano" },
      { v: "maybe", label: "Zvažuji to" },
      { v: "no", label: "Ne" },
    ],
  },
  {
    id: "startDate",
    type: "date",
    title: "Kdy chcete začít podnikat?",
    help: "Od tohoto data spočítáme lhůty pro ohlášení.",
    when: isStart,
    min: "2026-01-01",
    max: "2027-12-31",
  },
  {
    id: "startAct",
    type: "single",
    title: "Bude to hlavní, nebo vedlejší činnost?",
    when: isStart,
    options: [
      { v: "main", label: "Hlavní" },
      { v: "side_emp", label: "Vedlejší vedle zaměstnání" },
      { v: "side_other", label: "Vedlejší jako student, rodič na rodičovské nebo důchodce" },
    ],
  },
  {
    id: "startPausal",
    type: "single",
    title: "Chcete rovnou vstoupit do paušálního režimu?",
    help: "Nejde to, pokud jste plátce DPH nebo máte zaměstnání se zálohovou daní.",
    when: (a) => isStart(a) && a.startAct !== "side_emp",
    options: [
      { v: "yes", label: "Ano" },
      { v: "no", label: "Ne / ještě nevím" },
    ],
  },
  {
    id: "abroad",
    type: "single",
    title: "Máte vazbu na Slovensko nebo jiný stát?",
    help: "Například jste se přistěhovali, máte tam rodinu, práci nebo příjmy.",
    options: [
      { v: "no", label: "Ne, jen Česko" },
      { v: "sk", label: "Ano, Slovensko" },
      { v: "other", label: "Ano, jiný stát" },
    ],
  },
  {
    id: "resid",
    type: "single",
    title: "Kde jste byli v roce 2026 daňovým rezidentem?",
    help: "Rezidentem ČR jste, pokud tu máte bydliště nebo jste tu pobývali alespoň 183 dní. Při bydlišti v obou státech rozhoduje smlouva.",
    when: (a) => a.abroad && a.abroad !== "no",
    options: [
      { v: "cz", label: "V Česku" },
      { v: "foreign", label: "Na Slovensku / v druhém státě" },
      { v: "unsure", label: "Nejsem si jistý/á" },
    ],
  },
  {
    id: "abroadInc",
    type: "multi",
    title: "Jaké příjmy jste v roce 2026 měli v zahraničí?",
    when: (a) => a.abroad && a.abroad !== "no",
    options: [
      { v: "job", label: "Ze zaměstnání" },
      { v: "biz", label: "Z podnikání" },
      { v: "other", label: "Jiné (nájem, investice…)" },
      { v: "none", label: "Žádné", exclusive: true },
    ],
  },
  {
    id: "deductions",
    type: "multi",
    title: "Které slevy nebo odpočty by se vás mohly týkat?",
    help: "Díky nim můžete zaplatit méně nebo dostat peníze zpět.",
    when: (a) => hasYear(a) && (!inPausal(a) || isWorker(a)),
    options: [
      { v: "kids", label: "Děti" },
      { v: "spouse", label: "Manžel/ka s dítětem do 3 let a nízkými příjmy" },
      { v: "mortgage", label: "Úroky z hypotéky nebo úvěru na bydlení" },
      { v: "pension", label: "Penzijní spoření, DIP, životní pojištění, dlouhodobá péče" },
      { v: "gifts", label: "Dary nebo darování krve" },
      { v: "disability", label: "Invalidita nebo průkaz ZTP/P" },
      { v: "none", label: "Nic z toho", exclusive: true },
    ],
  },
  {
    id: "method",
    type: "single",
    title: "Jak chcete přiznání podat, pokud ho budete podávat?",
    help: "Podle způsobu podání se liší termín.",
    when: (a) => hasYear(a) && (!inPausal(a) || isWorker(a)),
    options: [
      { v: "online", label: "Sám/sama elektronicky", hint: "do 3. 5. 2027" },
      { v: "advisor", label: "Přes daňového poradce", hint: "do 1. 7. 2027" },
      { v: "paper", label: "Papírově", hint: "do 1. 4. 2027", when: (a) => !isOsvc(a) },
    ],
  },
  {
    id: "lastTax",
    type: "single",
    title: "Kolik vám vyšla daň v posledním podaném přiznání?",
    help: "Podle toho se platí zálohy na daň.",
    when: (a) => (isOsvc(a) && !inPausal(a) && a.started === "no") || (picked(a, "other") && !isOsvc(a)),
    options: [
      { v: "low", label: "Do 30 000 Kč nebo jsem nepodával/a" },
      { v: "mid", label: "30 000 až 150 000 Kč" },
      { v: "high", label: "Více než 150 000 Kč" },
      { v: "unsure", label: "Nevím" },
    ],
  },
];

function has(list, v) {
  return Array.isArray(list) && list.includes(v);
}

function picked(a, v) {
  return has(a.main, v);
}

function isOsvc(a) {
  return picked(a, "osvc");
}

function isStart(a) {
  return picked(a, "start");
}

function isWorker(a) {
  return picked(a, "emp") || picked(a, "student");
}

/** Je co řešit za rok 2026 (cokoliv kromě pouhého plánu začít podnikat). */
function hasYear(a) {
  return ["osvc", "emp", "student", "other"].some((v) => picked(a, v));
}

function needsSide20(a) {
  return a.act === "side_emp" || isWorker(a);
}

/** Paušální daň neplatí, pokud byl v roce příjem ze zaměstnání se zálohovou daní (§ 7a ZDP). */
function pausalJobConflict(a) {
  return inPausal(a) && ["one_pink", "pink_plus_wh", "multi_adv", "no_pink"].includes(a.jobs);
}

function inPausal(a) {
  return isOsvc(a) && a.pausal === "yes" && (a.pausalOk === "yes" || a.pausalOk === "band");
}

function hasTaxableExtras(a) {
  const x = a.extras || [];
  return (
    x.includes("rent") ||
    x.includes("sale") ||
    x.includes("platform") ||
    x.includes("foreigndiv") ||
    (x.includes("invest") && a.invest === "short")
  );
}

export function visibleOptions(q, answers) {
  return (q.options || []).filter((o) => !o.when || o.when(answers));
}

export function questionTitle(q, answers) {
  return typeof q.title === "function" ? q.title(answers) : q.title;
}

function isValid(q, value, answers) {
  if (q.type === "date") {
    return (
      typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !Number.isNaN(Date.parse(value + "T00:00:00Z")) &&
      toIso(fromIso(value)) === value &&
      value >= q.min &&
      value <= q.max
    );
  }
  const allowed = visibleOptions(q, answers);
  if (q.type === "multi") {
    if (!Array.isArray(value) || value.length === 0 || value.length > allowed.length) return false;
    if (new Set(value).size !== value.length) return false;
    if (!value.every((v) => allowed.some((o) => o.v === v))) return false;
    const chosen = value.map((v) => allowed.find((o) => o.v === v));
    if (chosen.some((o) => (o.excludes || []).some((x) => value.includes(x)))) return false;
    return !(value.length > 1 && chosen.some((o) => o.exclusive));
  }
  return allowed.some((o) => o.v === value);
}

/**
 * Projde otázky v pořadí a vrátí jen platné odpovědi na viditelné otázky
 * a první nezodpovězenou otázku (null = hotovo).
 */
export function walk(raw) {
  const answers = {};
  const path = [];
  const input = raw && typeof raw === "object" ? raw : {};
  for (const q of QUESTIONS) {
    if (q.when && !q.when(answers)) continue;
    const value = Object.prototype.hasOwnProperty.call(input, q.id) ? input[q.id] : undefined;
    if (value === undefined || !isValid(q, value, answers)) {
      return { answers, path, next: q };
    }
    answers[q.id] = Array.isArray(value) ? [...value] : value;
    path.push(q.id);
  }
  return { answers, path, next: null };
}

/* ---------- data ---------- */

const HOLIDAYS = new Set([
  "2026-12-24", "2026-12-25", "2027-01-01", "2027-03-26", "2027-03-29", "2027-05-01",
  "2027-05-08", "2027-07-05", "2027-07-06", "2027-09-28", "2027-10-28", "2027-11-17",
  "2027-12-24", "2027-12-25", "2027-12-26", "2028-01-01", "2028-04-14", "2028-04-17",
  "2028-05-01", "2028-05-08",
]);

export function fromIso(s) {
  return new Date(s + "T00:00:00Z");
}

export function toIso(d) {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  const d = fromIso(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

/** Lhůta končící o víkendu nebo svátku se posouvá na nejbližší pracovní den. */
export function workday(iso) {
  let s = iso;
  while ([0, 6].includes(fromIso(s).getUTCDay()) || HOLIDAYS.has(s)) s = addDays(s, 1);
  return s;
}

export function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
}

const RETURN_DUE = { paper: "2027-04-01", online: "2027-05-03", advisor: "2027-07-01" };
const REPORT_DUE = { paper: "2027-05-03", online: "2027-06-03", advisor: "2027-08-02" };

/* ---------- plán ---------- */

export function buildPlan(raw, today = toIso(new Date())) {
  const { answers: a, next } = walk(raw);
  if (next) return null;

  const tasks = [];
  const warnings = [];
  const tips = [];
  const docs = new Set();
  const task = (id, date, title, desc, extra = {}) => tasks.push({ id, date, title, desc, ...extra });

  if (isStart(a)) planStart(a, today, { task, warnings, tips, docs });
  const verdict = hasYear(a) ? planYear(a, { task, warnings, tips, docs }) : startVerdict(a);
  if (hasYear(a) && isStart(a)) verdict.text += " Kroky pro zahájení podnikání najdete mezi termíny níže.";

  planAbroad(a, verdict, { task, warnings, tips, docs });

  tasks.sort((x, y) => (x.date || "0000").localeCompare(y.date || "0000"));
  for (const t of tasks) t.past = Boolean(t.date && !t.recur && t.date < today);

  return {
    answers: a,
    verdict,
    tasks,
    warnings,
    tips,
    docs: [...docs],
    summary: summarize(a),
  };
}

function summarize(a) {
  const out = [];
  for (const q of QUESTIONS) {
    if (!(q.id in a)) continue;
    const v = a[q.id];
    let text;
    if (q.type === "date") text = formatDate(v);
    else text = [].concat(v).map((x) => q.options.find((o) => o.v === x).label).join(", ");
    out.push({ question: questionTitle(q, a), answer: text });
  }
  return out;
}

function startVerdict(a) {
  const past = a.startDate;
  return {
    kind: "start",
    title: "Plán pro zahájení podnikání",
    text: `Zahájení ${formatDate(past)}. Nejdřív živnost a ohlášení pojišťovnám, potom pravidelné platby.`,
    reasons: [],
  };
}

function planStart(a, today, { task, warnings, tips, docs }) {
  const d = a.startDate;
  const pausal = a.startPausal === "yes";
  const main = a.startAct === "main";

  task("trade", d, "Ohlásit živnost", "Na živnostenském úřadě nebo přes Czech POINT. Jednotným registračním formulářem můžete zároveň splnit i ohlášení ČSSZ a zdravotní pojišťovně.");
  if (pausal) {
    const due = d <= "2027-01-11" && d >= "2027-01-01" ? "2027-01-11" : d;
    task("pausal-in", due, "Podat oznámení o vstupu do paušálního režimu", "Formulář 25 5255. Ve stejné lhůtě musí být ohlášeno i zahájení činnosti ČSSZ a zdravotní pojišťovně. Zmeškanou lhůtu nelze prodloužit.", { critical: true });
    const first = nextMonthDay(d, 20);
    task("pausal-adv", first, "Paušální záloha (každý měsíc do 20.)", "Jedna platba na daň i pojistné. Záloha za měsíc zahájení je splatná do 20. dne následujícího měsíce. Částku ověřte pro příslušný rok a pásmo.", { recur: monthly(20) });
  }
  task("zp-start", workday(addDays(d, 8)), "Nejzazší termín: ohlášení zdravotní pojišťovně", "Zahájení samostatné výdělečné činnosti se hlásí do 8 dnů (pokud jste to neudělali přes jednotný registrační formulář).");
  task("cssz-start", workday(addDays(d, 15)), "Nejzazší termín: ohlášení ČSSZ", "Zahájení samostatné výdělečné činnosti se hlásí okresní správě sociálního zabezpečení do 15 dnů (pokud jste to neudělali přes jednotný registrační formulář).");

  if (!pausal && main) {
    task("zp-adv", workday(nextMonthDay(d, 8)), "Záloha na zdravotní pojištění (každý měsíc do 8.)", "Záloha za měsíc se platí do 8. dne následujícího měsíce. Minimum pro rok 2026 je 3 306 Kč; pro rok 2027 si ověřte novou částku.", { recur: monthly(8) });
    tips.push("Pokud jste v předchozích 5 kalendářních letech nebyli OSVČ, v roce zahájení a v roce následujícím nemusíte platit zálohy na důchodové pojištění (neplatí v paušálním režimu). Pojistné se pak doplatí po podání přehledu, odkládejte si na něj.");
    tips.push("Dobrovolně si můžete platit zálohy i tak, abyste se vyhnuli vysokému jednorázovému doplatku.");
  }
  if (!pausal && !main) {
    tips.push("U vedlejší činnosti obvykle neplatíte v prvním roce zálohy a neplatí pro vás minimální vyměřovací základ na zdravotní pojištění. Vedlejší činnost ale musíte ČSSZ i pojišťovně doložit.");
  }
  if (a.startAct === "side_emp") {
    tips.push("Zaměstnanec s příjmy z podnikání do 20 000 Kč ročně (a jedním zaměstnavatelem s prohlášením) nemusí podávat přiznání. Přehledy pro ČSSZ a pojišťovnu ale podává.");
  }

  const year = Number(d.slice(0, 4));
  if (year === 2026) {
    warnings.push("Za rok 2026 už pro vás platí povinnosti OSVČ. Po splnění ohlášení projděte průvodce znovu s volbou „Podnikám na IČO“.");
  } else if (!pausal) {
    task("ret-next", `${year + 1}-03-01`, `Začít připravovat přiznání za rok ${year}`, "Přiznání a poté přehledy pro ČSSZ a zdravotní pojišťovnu. Přesné termíny si na jaře ověřte.");
  }
  if (d < today) warnings.push("Zadané datum zahájení už uplynulo. Pokud jste ohlášení ještě nepodali, udělejte to co nejdříve.");
  warnings.push("Podnikajícím fyzickým osobám se zřizuje datová schránka. Přiznání pak musíte podávat elektronicky.");
  tips.push("Od prvního dne evidujte příjmy a výdaje. Podle skutečnosti se pak rozhodnete mezi skutečnými a paušálními výdaji (80 / 60 / 40 / 30 %).");
  ["Občanský průkaz nebo pas", "Doklad k sídlu podnikání (souhlas vlastníka)", "Doklad o odborné způsobilosti, pokud jde o řemeslnou nebo vázanou živnost", "Číslo bankovního účtu pro platby pojistného"].forEach((x) => docs.add(x));
}

function nextMonthDay(iso, day) {
  const d = fromIso(iso);
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, day)));
}

function monthly(day) {
  return `RRULE:FREQ=MONTHLY;BYMONTHDAY=${day};COUNT=12`;
}

function decide(a) {
  const must = [];
  const maybe = [];
  const worth = [];
  const jobs = a.jobs;
  const abroadAny = a.abroad !== "no" && a.abroadInc && !a.abroadInc.includes("none");
  const claims = a.deductions && !a.deductions.includes("none");

  if (isOsvc(a)) {
    if (pausalJobConflict(a)) must.push("Měli jste zaměstnání se zálohovou daní, takže se vaše daň nerovná paušální dani.");
    if (a.pausal === "yes" && a.pausalOk === "no") must.push("Porušili jste podmínky paušálního režimu, takže se vaše daň nerovná paušální dani.");
    if (a.pausalOk === "unsure") maybe.push("Je potřeba ověřit, jestli jste podmínky paušálního režimu splnili.");
    if (a.income50 === "yes") must.push("Jako OSVČ máte zdanitelné příjmy nad 50 000 Kč.");
    if (a.income50 === "loss" || a.side20 === "loss") must.push("Vykazujete daňovou ztrátu.");
    if (a.side20 === "yes") must.push("Vedle zaměstnání máte jiné příjmy nad 20 000 Kč.");
  }
  if (jobs === "multi_adv") must.push("Měli jste souběžně více zaměstnavatelů se zálohovou daní.");
  if (jobs === "no_pink") must.push("Někde vám strhávali zálohovou daň bez podepsaného prohlášení.");
  if (jobs === "unsure") maybe.push("Nevíte, jak se vám danilo. Rozhodnou potvrzení od zaměstnavatelů.");

  if (a.extraSum === "yes") must.push(!isWorker(a) ? "Vaše zdanitelné příjmy přesáhly 50 000 Kč." : "Vedle zaměstnání máte jiné zdanitelné příjmy nad 20 000 Kč.");
  if (a.extraSum === "unsure") maybe.push("Je potřeba spočítat, které z vašich dalších příjmů jsou zdanitelné.");

  if (abroadAny && a.resid === "cz" && !isOsvc(a)) must.push("Jako daňový rezident ČR s příjmy ze zahraničí je zpravidla musíte uvést v českém přiznání.");
  if (a.resid === "foreign" && claims) must.push("Jako daňový nerezident můžete slevy a odpočty uplatnit jen přes přiznání (a jen při splnění podmínek, typicky 90 % příjmů z ČR).");
  if (a.resid === "unsure") maybe.push("Nejdřív je potřeba určit, kde jste daňovým rezidentem.");

  if (jobs === "only_wh") worth.push(a.earn === "high" ? "Sraženou daň můžete zahrnout do přiznání. Při vyšším výdělku ale vrácena být nemusí." : "Sraženou 15% daň si můžete vzít zpět přes daňové přiznání.");
  if (jobs === "pink_plus_wh" && (a.earn === "low" || claims)) worth.push("Zahrnutím sražené daně do přiznání můžete dostat přeplatek.");

  return { must, maybe, worth, jobs, claims };
}

function planYear(a, ctx) {
  const { task, warnings, tips, docs } = ctx;
  const pausal = inPausal(a) && !pausalJobConflict(a);
  const d = decide(a);
  const method = a.method || "online";
  const osvc = isOsvc(a);
  const employed = isWorker(a) || a.act === "side_emp";

  let verdict;
  if (pausal) {
    verdict = { kind: "pausal", title: "Přiznání ani přehledy nepodáváte", text: "Pokud se vaše daň rovná paušální dani, přiznání k dani z příjmů ani přehledy za rok 2026 nepodáváte. Hlídejte měsíční zálohy a lednové lhůty.", reasons: [] };
    if (a.pausalOk === "band") verdict.text += " Protože příjmy přesáhly zvolené pásmo, musíte podat oznámení o jiné výši paušální daně a doplatit rozdíl.";
  } else if (d.must.length) {
    verdict = { kind: "must", title: "Daňové přiznání podat musíte", text: `Termín při vámi zvoleném způsobu: ${formatDate(RETURN_DUE[method])}. Ve stejný den je splatná i daň.`, reasons: d.must.concat(d.maybe) };
  } else if (d.maybe.length) {
    verdict = { kind: "check", title: "Povinnost je potřeba ověřit", text: "Z odpovědí nejde povinnost jednoznačně určit. Ověřte ji do konce ledna a mezitím se připravte, jako byste podávali.", reasons: d.maybe };
  } else if (d.worth.length) {
    verdict = { kind: "worth", title: "Přiznání nemusíte, ale vyplatí se", text: "Podle odpovědí vám povinnost nevzniká, můžete ale dostat peníze zpět.", reasons: d.worth };
  } else if (d.claims && d.jobs === "one_pink") {
    verdict = { kind: "settlement", title: "Stačí roční zúčtování u zaměstnavatele", text: "Přiznání podle odpovědí podávat nemusíte. Slevy a odpočty uplatníte v ročním zúčtování.", reasons: [] };
  } else {
    verdict = { kind: "no", title: "Přiznání podle odpovědí podávat nemusíte", text: "Zkontrolujte si ale potvrzení od plátců a upozornění níže.", reasons: [] };
  }
  const filing = ["must", "check", "worth"].includes(verdict.kind);

  /* paušální režim */
  if (pausal) {
    if (a.pausalOk === "band") task("pausal-band", "2027-01-11", "Podat oznámení o jiné výši paušální daně", "Podává se do 10. dne následujícího roku (10. 1. 2027 je neděle). Rozdíl doplaťte nejpozději v termínu pro přiznání. Zmeškanou lhůtu nelze prodloužit.", { critical: true });
    task("pausal-change", "2027-01-11", "Poslední den pro změnu pásma nebo vystoupení z paušálního režimu", "Jen pokud chcete něco měnit. Jinak v režimu pokračujete.");
    task("pausal-adv", "2027-01-20", "Paušální záloha (každý měsíc do 20.)", "Zkontrolujte výši pro rok 2027 (I. pásmo 9 661 Kč) a upravte trvalý příkaz.", { recur: monthly(20) });
    docs.add("Evidence příjmů za rok 2026 (kvůli kontrole pásma)");
  }

  if (a.pausal === "yes" && !pausal) warnings.push("Porušení podmínek v roce 2026 nemusí znamenat konec paušálního režimu. Ověřte si, jestli v něm pro rok 2027 zůstáváte, a zaplacené paušální zálohy v přiznání a přehledech započtěte.");

  /* konec roku 2026 */
  if (!pausal && d.claims && a.deductions.some((x) => ["pension", "gifts"].includes(x))) {
    task("yearend", "2026-12-18", "Poslední šance snížit daň za rok 2026", "Do 31. 12. 2026 musí odejít příspěvek na penzijní spoření / DIP (odpočet až 48 000 Kč), dary i proběhnout darování krve. Pošlete platby s rezervou.");
  }

  /* podklady */
  if (employed) {
    task("confirm", "2027-01-15", "Vyžádat potvrzení o příjmech od všech zaměstnavatelů", "„Potvrzení o zdanitelných příjmech“ a u dohod se srážkovou daní i potvrzení o sražené dani. Zaměstnavatel je musí vydat do 10 dnů od žádosti.");
    docs.add("Potvrzení o zdanitelných příjmech od každého zaměstnavatele");
    if (["only_wh", "pink_plus_wh"].includes(d.jobs)) docs.add("Potvrzení o dani vybrané srážkou");
  }
  if (picked(a, "student")) docs.add("Potvrzení o studiu (pro daňové zvýhodnění uplatňované rodiči)");

  if (verdict.kind === "settlement" || (d.jobs === "one_pink" && !filing && !osvc)) {
    task("settle", "2027-02-15", "Požádat zaměstnavatele o roční zúčtování záloh", "Žádost a doklady ke slevám a odpočtům odevzdejte do 15. 2. 2027. Roční zúčtování se dělá u posledního zaměstnavatele s podepsaným prohlášením.", { critical: d.claims });
  }

  /* přiznání */
  if (filing) {
    const due = RETURN_DUE[method];
    if (verdict.kind === "check") task("check", "2027-01-29", "Ověřit, jestli musíte podat přiznání", "Projděte potvrzení od plátců a případně se poraďte s účetním nebo daňovým poradcem.", { critical: true });
    if (method === "advisor") task("advisor", "2027-02-26", "Domluvit daňového poradce a podepsat plnou moc", "Předejte mu podklady s dostatečnou rezervou.");
    task("prep", "2027-03-01", "Připravit podklady a spočítat přiznání", "Zkontrolujte seznam dokladů v plánu.");
    if (verdict.kind === "worth") {
      task("return", due, "Podat přiznání a požádat o vrácení přeplatku", "V přiznání vyplňte i žádost o vrácení přeplatku s číslem účtu. Zahrnout musíte všechny příjmy se srážkovou daní, ne jen některé.");
    } else {
      task("return", due, "Podat přiznání a zaplatit daň", `Podání: ${method === "paper" ? "na finanční úřad nebo poštou" : "přes portál MOJE daně (www.mojedane.cz), datovou schránkou nebo přes poradce"}. Účet finančního úřadu 721-matrika/0710, variabilní symbol obvykle rodné číslo bez lomítka. Peníze musí být v tento den na účtu úřadu.`, { critical: true });
    }
  }

  /* OSVČ: přehledy a zálohy na pojistné */
  if (osvc && !pausal) {
    const rep = filing ? REPORT_DUE[method] : "2027-05-03";
    task("reports", rep, "Podat přehledy ČSSZ a zdravotní pojišťovně", filing ? "Do měsíce po uplynutí lhůty pro daňové přiznání." : "Přehledy podávají i OSVČ, které přiznání podávat nemusí. Termín je uveden opatrně, můžete podat dříve.", { critical: true });
    task("balance", workday(addDays(rep, 8)), "Doplatit pojistné z přehledů", "Doplatek je splatný do 8 dnů. Pokud podáte přehled dřív, běží lhůta dřív. Zároveň si nastavte nové výše záloh.");
    if (a.act && a.pausal27 !== "yes") {
      if (a.act === "main") {
        task("zp-adv", "2027-01-08", "Záloha na zdravotní pojištění (každý měsíc do 8.)", "Záloha za měsíc se platí do 8. dne následujícího měsíce. Minimum pro rok 2026 je 3 306 Kč, pro rok 2027 si ověřte novou částku.", { recur: monthly(8) });
        if (a.started === "no") {
          task("cssz-adv", "2027-01-20", "Záloha na sociální pojištění (zaplatit do konce měsíce)", "Připomínka je nastavená s rezervou na 20. den. Minimum pro hlavní činnost bylo v druhé polovině 2026 5 005 Kč, pro rok 2027 si ověřte novou částku.", { recur: monthly(20) });
        } else {
          tips.push("Začali jste v roce 2026: pokud jste v předchozích 5 kalendářních letech nebyli OSVČ, v letech 2026 a 2027 nemusíte platit zálohy na důchodové pojištění. Pojistné doplatíte po přehledu.");
        }
      } else {
        tips.push("Vedlejší činnost: zálohy na sociální pojištění platíte jen tehdy, pokud vám povinnost vyplyne z přehledu (rozhodná částka za celý rok 2026 je 117 521 Kč, krátí se za měsíce bez činnosti). Zdravotní zálohy se řídí posledním přehledem.");
      }
    }
    if (a.pausal27 === "yes") {
      task("pausal-in", "2027-01-11", "Podat oznámení o vstupu do paušálního režimu", "Formulář 25 5255. Zkontrolujte podmínky (nejste plátce DPH, limit příjmů, žádné zaměstnání se zálohovou daní k 1. 1.). Zmeškanou lhůtu nelze prodloužit.", { critical: true });
      task("zp-dec", "2027-01-08", "Doplatit prosincovou zálohu na zdravotní pojištění", "Pokud jste za prosinec 2026 zálohu platit měli, je splatná do 8. 1. 2027.");
      task("pausal-adv", "2027-01-20", "Paušální záloha (každý měsíc do 20.)", "I. pásmo v roce 2027 je 9 661 Kč. Ověřte si pásmo a částku.", { recur: monthly(20) });
    }
    if (a.pausal27 === "maybe") {
      task("pausal-decide", "2027-01-04", "Rozhodnout se o paušálním režimu (oznámení do 11. 1.)", "Porovnejte paušální daň se skutečnými a paušálními výdaji. Pozor na ztrátu slev na děti a odpočtů.", { critical: true });
    }
    tips.push("Porovnejte skutečné výdaje s paušálními: 80 % (řemesla a zemědělství, max. 1 600 000 Kč), 60 % (ostatní živnosti, max. 1 200 000 Kč), 40 % (jiné samostatné činnosti, max. 800 000 Kč), 30 % (pronájem obchodního majetku, max. 600 000 Kč).");
    docs.add("Evidence příjmů a výdajů nebo účetnictví za rok 2026");
    docs.add("Přehled zaplacených záloh na daň a pojistné");
    docs.add("Bankovní výpisy a faktury");
  }

  /* zálohy na daň */
  if (a.lastTax === "mid" || a.lastTax === "high") {
    const dates = a.lastTax === "mid" ? ["2026-12-15", "2027-06-15", "2027-12-15"] : ["2026-12-15", "2027-03-15", "2027-06-15", "2027-09-15", "2027-12-15"];
    const share = a.lastTax === "mid" ? "40 %" : "25 %";
    for (const date of dates) {
      task("tax-adv-" + date, date, "Záloha na daň z příjmů", `Zpravidla ${share} poslední známé daňové povinnosti. Po podání přiznání za rok 2026 se výše záloh přepočítá.`);
    }
    if (employed) warnings.push("U zaměstnance se zálohy z přiznání neplatí, pokud příjmy ze zaměstnání tvoří aspoň 50 % základu daně; při 15–50 % se platí poloviční.");
  }
  if (a.lastTax === "unsure") warnings.push("Zjistěte si poslední daňovou povinnost (v DIS+ nebo v loňském přiznání). Nad 30 000 Kč se platí zálohy, nejbližší termín je 15. 12. 2026.");

  planExtras(a, ctx);
  planDeductions(a, filing, ctx);
  planVat(a, ctx);

  if (picked(a, "student")) {
    if (["only_wh", "pink_plus_wh"].includes(d.jobs)) tips.push("Sleva na poplatníka je 30 840 Kč ročně. Do hrubého příjmu 205 600 Kč tak daň vychází nulová a vše sražené se vám může vrátit.");
    tips.push("Student do 26 let má zdravotní pojištění hrazené státem. Dohlédněte, aby pojišťovna věděla, že studujete.");
  }
  if (picked(a, "emp") && d.jobs === "one_pink") tips.push("Prohlášení můžete mít v jednu chvíli jen u jednoho zaměstnavatele. Podepište ho tam, kde vyděláváte nejvíc.");
  if (filing && method !== "paper") tips.push("Nejrychlejší cesta: MOJE daně (DIS+) s přihlášením přes bankovní identitu, část údajů se předvyplní.");
  if (filing) {
    tips.push("Pozdní podání: po 5 pracovních dnech pokuta 0,05 % daně denně (nejvýše 5 %). Když nestíháte platit, požádejte o posečkání nebo splátky.");
    docs.add("Číslo bankovního účtu pro případné vrácení přeplatku");
  }

  return verdict;
}

function planExtras(a, { warnings, tips, docs }) {
  const x = a.extras || [];
  if (x.includes("invest")) {
    if (a.invest === "small") tips.push("Prodeje cenných papírů (a obdobně krypta) do 100 000 Kč za rok jsou osvobozené. Hlídá se součet prodejů, ne zisk.");
    if (a.invest === "long") tips.push("Prodej po více než 3 letech držení je osvobozený (u krypta s horním limitem 40 mil. Kč). Uschovejte doklady o datu nákupu. Osvobozený příjem nad 5 mil. Kč se musí oznámit finančnímu úřadu.");
    if (a.invest === "short") tips.push("Zdanitelný prodej patří do § 10: daní se rozdíl mezi prodejní a nákupní cenou včetně poplatků. Ztrátu z jednoho druhu příjmu nelze odečíst od jiných druhů.");
    docs.add("Výpisy od brokera nebo burzy s daty a cenami nákupů a prodejů");
  }
  if (x.includes("rent")) {
    tips.push("Nájem se daní v § 9: porovnejte skutečné výdaje s paušálem 30 % (max. 600 000 Kč).");
    docs.add("Nájemní smlouvy, přehled přijatého nájemného a výdajů");
  }
  if (x.includes("sale")) {
    tips.push("Osvobození při prodeji: bydlení po 2 letech, ostatní nemovitosti po 10 letech (nebo při použití na vlastní bydlení), auto, loď či letadlo po 1 roce. Běžné osobní věci bývají osvobozené.");
    warnings.push("U prodeje nemovitosti si zkontrolujte přesné podmínky a lhůtu pro oznámení při využití peněz na vlastní bydlení.");
    docs.add("Kupní a prodejní smlouvy, doklady o nabytí");
  }
  if (x.includes("platform")) {
    tips.push("Platformy předávají údaje o prodejcích finanční správě (DAC7). Jednorázový prodej vlastních věcí je jiný případ než soustavné vydělávání, to už může být podnikání.");
    warnings.push("Zařazení příjmů z platforem (hlavně Airbnb a tvorby obsahu) si nechte ověřit, záleží na konkrétní situaci.");
    docs.add("Přehledy výplat z platforem");
  }
  if (x.includes("foreigndiv")) {
    tips.push("Zahraniční dividendy a úroky se uvádějí v § 8, lze je dát i do samostatného základu daně se sazbou 15 % (příloha č. 4). Sraženou zahraniční daň započtěte podle smlouvy o zamezení dvojího zdanění.");
    docs.add("Potvrzení o vyplacených dividendách a sražené dani");
  }
}

function planDeductions(a, filing, { task, tips, docs }) {
  const x = a.deductions || [];
  if (x.includes("kids")) {
    tips.push("Zvýhodnění na děti: 15 204 / 22 320 / 27 840 Kč ročně na 1. / 2. / 3. a další dítě. Daňový bonus vyžaduje příjmy ze zaměstnání nebo podnikání aspoň 134 400 Kč.");
    docs.add("Rodné listy dětí, potvrzení o studiu, potvrzení druhého rodiče");
  }
  if (x.includes("spouse")) {
    tips.push("Sleva na manžela/manželku 24 840 Kč: dítě do 3 let ve společné domácnosti a vlastní příjem partnera do 68 000 Kč (peněžitá pomoc v mateřství se počítá, rodičovský příspěvek ne).");
    docs.add("Doklady o příjmech manžela/manželky a oddací list");
  }
  if (x.includes("mortgage")) {
    tips.push("Úroky z úvěru na bydlení: odpočet až 150 000 Kč ročně (u úvěrů před rokem 2021 až 300 000 Kč).");
    docs.add("Potvrzení banky o zaplacených úrocích, úvěrová smlouva");
  }
  if (x.includes("pension")) {
    tips.push("Penzijní spoření, DIP, životní pojištění a pojištění dlouhodobé péče: odpočet dohromady až 48 000 Kč ročně.");
    docs.add("Potvrzení penzijní společnosti, pojišťovny nebo poskytovatele DIP");
  }
  if (x.includes("gifts")) {
    tips.push("Dary: aspoň 1 000 Kč nebo 2 % základu daně, nejvýše 30 %. Bezplatné darování krve se cení na 3 000 Kč za odběr.");
    docs.add("Darovací smlouvy nebo potvrzení, potvrzení o odběru krve");
  }
  if (x.includes("disability")) {
    tips.push("Slevy: invalidita 1. a 2. stupně 2 520 Kč, 3. stupně 5 040 Kč, průkaz ZTP/P 16 140 Kč ročně.");
    docs.add("Rozhodnutí o přiznání invalidního důchodu nebo průkaz ZTP/P");
  }
  const needsConfirm = x.some((v) => ["mortgage", "pension", "gifts"].includes(v));
  if (needsConfirm) {
    task("proofs", "2027-02-05", "Sehnat potvrzení pro odpočty", "Banka, penzijní společnost, pojišťovna a příjemci darů. Potvrzení obvykle chodí v lednu.");
  }
}

function planVat(a, { task, warnings }) {
  const x = a.vat || [];
  if (x.includes("over")) {
    warnings.push("Obrat přes 2 000 000 Kč znamená registraci k DPH: přihlášku podejte do 10 pracovních dnů od překročení. Nad 2 536 500 Kč se stáváte plátcem už následující den. Pokud jste přihlášku nepodali, řešte to hned.");
    task("vat", null, "Zkontrolovat registraci k DPH (ihned)", "Ověřte datum překročení obratu a podejte přihlášku. Plátce DPH nemůže být v paušálním režimu.", { critical: true });
  }
  if (x.includes("foreign")) {
    warnings.push("Při nákupu služeb ze zahraničí se můžete stát identifikovanou osobou k DPH i s malým obratem: registrace do 15 dnů a přiznání k DPH do 25. dne po měsíci, ve kterém povinnost vznikla. Ověřte s účetním.");
    task("ident", null, "Prověřit povinnost identifikované osoby k DPH", "Týká se například reklamy od Meta nebo Google a zahraničního softwaru.", { critical: true });
  }
  if (x.includes("payer")) warnings.push("Jako plátce DPH máte další měsíční nebo čtvrtletní povinnosti, které tento průvodce neřeší.");
}

function planAbroad(a, verdict, { task, warnings, tips, docs }) {
  if (!a.abroad || a.abroad === "no") return;
  const sk = a.abroad === "sk";
  const inc = a.abroadInc || [];
  const anyInc = !inc.includes("none");
  const country = sk ? "Slovensku" : "zahraničí";

  if (a.resid === "cz") {
    tips.push("Rezident ČR daní v Česku celosvětové příjmy. Dvojímu zdanění brání smlouva: u zaměstnání zdaněného v zahraničí se použije vynětí s výhradou progrese nebo zápočet daně.");
    if (sk && anyInc) tips.push("Příjmy v eurech přepočtěte jednotným kurzem za rok 2026, který finanční správa vyhlásí na začátku roku 2027.");
  }
  if (a.resid === "foreign") warnings.push(`Jako rezident jiného státu daníte v ČR jen příjmy z českých zdrojů a celosvětové příjmy řešíte ve státě rezidence${sk ? " (Slovensko)" : ""}.`);
  if (a.resid === "unsure") warnings.push("Určení rezidence rozhoduje o všem ostatním. Posuzuje se stálý byt, středisko životních zájmů, obvyklý pobyt a občanství. Doporučujeme konzultaci.");

  if (anyInc) {
    task("abroad-docs", "2027-02-12", `Sehnat potvrzení o příjmech a zaplacené dani na ${country}`, "Bez nich nelze v přiznání správně vyloučit dvojí zdanění.");
    docs.add(`Potvrzení o příjmech a dani ze zahraničí${sk ? " (potvrdenie o zdaniteľných príjmoch)" : ""}`);
  }
  if (sk && (anyInc || a.resid === "foreign")) {
    task("sk-return", "2027-03-31", "Slovensko: termín pro daňové přiznání", "Platí, pokud vám na Slovensku vznikla povinnost podat přiznání (rezident SR s příjmy nad limitem, případně nerezident s příjmy ze zdrojů na Slovensku). Lhůtu lze oznámením prodloužit. Limit i povinnost si ověřte u slovenské finanční správy.");
  }
  if (!sk) warnings.push("U jiného státu než Slovensko si ověřte jeho lhůty a smlouvu o zamezení dvojího zdanění.");

  const selfEmployed = isOsvc(a) || isStart(a);
  if (selfEmployed || inc.includes("biz") || inc.includes("job")) {
    warnings.push("Pojistné se v EU platí jen v jednom státě. Pokud máte současně činnost ve dvou státech, nahlaste to správě sociálního zabezpečení do 30 dnů a vyřiďte formulář A1. Při zaměstnání v jednom a podnikání v druhém státě obvykle rozhoduje stát zaměstnání.");
  }
  if (a.resid === "cz" && sk) docs.add("Doklady o bydlišti v ČR (pro určení rezidence)");
}
