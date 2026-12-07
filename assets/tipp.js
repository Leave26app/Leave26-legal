// Leave26 Tippspiel – Tipprunde mit Quoten für Darts-Turniere (WM).
import { openStore } from "./tipp-store.js";

/* ------------------------------------------------------------------ */
/* Turnierformat                                                       */
/* ------------------------------------------------------------------ */
// PDC-WM: 128 Spieler, Sätze. first = Sätze zum Sieg.
const WM = [
  { r: 1, name: "1. Runde", first: 3 },
  { r: 2, name: "2. Runde", first: 3 },
  { r: 3, name: "3. Runde", first: 4 },
  { r: 4, name: "Achtelfinale", first: 4 },
  { r: 5, name: "Viertelfinale", first: 5 },
  { r: 6, name: "Halbfinale", first: 6 },
  { r: 7, name: "Finale", first: 7 },
];
const DEFAULT_RULES = { exact: 1, exactCap: null, fallback: 1.5, champ: 10, most180: 5, nine: 3, champCap: 50, most180Cap: 30 };

/* ------------------------------------------------------------------ */
/* Hilfen                                                              */
/* ------------------------------------------------------------------ */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) && n > 0 ? n : null; };
const fmtOdd = (o) => (o == null ? "–" : o.toFixed(2).replace(".", ","));
const fmtPts = (p) => (Math.round(p * 100) / 100).toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const fmtWhen = (ms) => { if (ms == null) return "Zeit folgt"; const d = new Date(ms); return `${DAYS[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}. ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const toLocalInput = (ms) => { if (ms == null) return ""; const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
const fromLocalInput = (v) => (v ? new Date(v).getTime() : null);
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
const roundOf = (r) => WM.find((x) => x.r === r) || { r, name: `Runde ${r}`, first: 3 };

/* Ergebnisse, die bei „first to n Sätze“ möglich sind */
function scoresFor(first) {
  const a = [], b = [];
  for (let l = 0; l < first; l++) { a.push([first, l]); b.push([l, first]); }
  return { a, b: b.reverse() };
}

/* Quoten für jedes exakte Ergebnis, abgeleitet aus den Siegquoten.
   Siegchance ohne Buchmacher-Marge -> Satz-Gewinnchance q -> Wahrscheinlichkeit
   jedes Satzergebnisses (Binomial) -> Quote = 1 / Wahrscheinlichkeit, gedeckelt. */
const binom = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
function winProb(q, n) { let s = 0; for (let l = 0; l < n; l++) s += binom(n - 1 + l, l) * Math.pow(q, n) * Math.pow(1 - q, l); return s; }
export function scoreOdds(m, cap = null) {
  if (!cap) cap = Infinity;
  if (!m.o1 || !m.o2) return null;
  const p = (1 / m.o1) / (1 / m.o1 + 1 / m.o2), n = m.first;
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (winProb(mid, n) < p) lo = mid; else hi = mid; }
  const q = (lo + hi) / 2, out = {};
  for (let l = 0; l < n; l++) {
    const c = binom(n - 1 + l, l);
    const pa = c * Math.pow(q, n) * Math.pow(1 - q, l), pb = c * Math.pow(1 - q, n) * Math.pow(q, l);
    out[`${n}:${l}`] = Math.min(cap, Math.round(10 / pa) / 10);
    out[`${l}:${n}`] = Math.min(cap, Math.round(10 / pb) / 10);
  }
  return out;
}

/* Punkte eines Tipps: richtiger Sieger = Siegquote, exaktes Ergebnis = Ergebnisquote */
export function points(m, tip, rules) {
  if (!tip || m.r1 == null || m.r2 == null) return null;
  const won = m.r1 > m.r2 ? 1 : 2;
  const tipWon = tip[0] > tip[1] ? 1 : 2;
  if (won !== tipWon) return { pts: 0, win: false, exact: false };
  const odd = (won === 1 ? m.o1 : m.o2) ?? rules.fallback;
  const exact = tip[0] === m.r1 && tip[1] === m.r2;
  if (!exact) return { pts: odd, win: true, exact: false };
  const so = scoreOdds(m, rules.exactCap);
  return { pts: so ? Math.max(so[`${m.r1}:${m.r2}`], odd) : odd + rules.exact, win: true, exact: true };
}

/* ------------------------------------------------------------------ */
/* Partien aus Text (z. B. von darts1.de kopiert)                      */
/* ------------------------------------------------------------------ */
export function parsePairings(text, year = new Date().getFullYear()) {
  const out = [];
  let day = null;
  for (let raw of text.split(/\r?\n/)) {
    let line = raw.replace(/ /g, " ").trim();
    if (!line) continue;
    const dm = line.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})?/);
    const sep = /\s+(?:-|–|—|vs\.?|v\.?|gegen)\s+/i;
    if (dm && !sep.test(line)) {
      const y = dm[3] ? (dm[3].length === 2 ? 2000 + +dm[3] : +dm[3]) : (+dm[2] < 7 ? year + 1 : year);
      day = { y, m: +dm[2] - 1, d: +dm[1] };
      continue;
    }
    if (!sep.test(line)) continue;
    let time = null;
    const tm = line.match(/\b(\d{1,2}):(\d{2})\b/);
    if (tm) { time = [+tm[1], +tm[2]]; line = line.replace(tm[0], " "); }
    if (dm) line = line.replace(dm[0], " ");
    const odds = [];
    line = line.replace(/(?<![\w])(\d{1,3}[.,]\d{1,2})(?![\w])/g, (x) => { odds.push(num(x)); return " "; });
    const [l, r] = line.split(sep);
    if (r == null) continue;
    const clean = (s) => s.replace(/\(\s*\d+\s*\)/g, " ").replace(/\[[^\]]*\]/g, " ").replace(/\b\d+\b/g, " ").replace(/\s{2,}/g, " ").replace(/^[\s:.,|-]+|[\s:.,|-]+$/g, "").trim();
    const p1 = clean(l), p2 = clean(r);
    if (!p1 || !p2) continue;
    let start = null;
    if (day && time) start = new Date(day.y, day.m, day.d, time[0], time[1]).getTime();
    out.push({ p1, p2, o1: odds[0] ?? null, o2: odds[1] ?? null, start });
  }
  return out;
}

/* Namen vergleichen: Akzente, Gross/klein, Vornamen egal */
const norm = (n) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
function sameName(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const lx = x.split(" "), ly = y.split(" ");
  const lastX = lx.slice(-1)[0], lastY = ly.slice(-1)[0];
  // Nachname gleich und einer ist Teil des anderen (z. B. "Littler" und "Luke Littler")
  if (lastX === lastY && (x.includes(y) || y.includes(x))) return true;
  // "van Gerwen" / "Michael van Gerwen"
  return x.endsWith(" " + y) || y.endsWith(" " + x);
}
function matchOdds(rows, matches) {
  const hit = [], miss = [];
  for (const r of rows) {
    const open = matches.filter((m) => m.p1 && m.p2 && m.r1 == null);
    let m = open.find((m) => (sameName(m.p1, r.p1) && sameName(m.p2, r.p2)) || (sameName(m.p1, r.p2) && sameName(m.p2, r.p1)));
    let swap = m ? !sameName(m.p1, r.p1) : false;
    if (!m) {
      // Zweiter Versuch: nur Nachnamen beider Spieler (z. B. "Ray Smith" statt "Raymond Smith")
      const last = (n) => norm(n).split(" ").slice(-1)[0];
      const c = open.filter((m) => (last(m.p1) === last(r.p1) && last(m.p2) === last(r.p2)) || (last(m.p1) === last(r.p2) && last(m.p2) === last(r.p1)));
      if (c.length === 1) { m = c[0]; swap = last(m.p1) !== last(r.p1); }
    }
    if (!m) { miss.push(r); continue; }
    hit.push({ m, o1: swap ? r.o2 : r.o1, o2: swap ? r.o1 : r.o2, start: r.start });
  }
  return { hit, miss };
}

/* Turnierbaum aus den Paarungen der 1. Runde */
function buildBracket(pairs) {
  const list = [];
  let size = pairs.length, r = 1;
  while (size >= 1) {
    for (let i = 1; i <= size; i++) {
      const id = `r${r}-${String(i).padStart(2, "0")}`;
      const p = r === 1 ? pairs[i - 1] : {};
      const nextSize = size / 2;
      list.push({
        id, round: r, no: i, first: roundOf(r).first,
        p1: p.p1 || "", p2: p.p2 || "", o1: p.o1 ?? null, o2: p.o2 ?? null, start: p.start ?? null,
        r1: null, r2: null, locked: false,
        next: nextSize >= 1 ? `r${r + 1}-${String(Math.ceil(i / 2)).padStart(2, "0")}` : null,
        slot: i % 2 === 1 ? 1 : 2,
      });
    }
    if (size === 1) break;
    size = size / 2; r++;
  }
  return list;
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */
const S = { store: null, code: null, group: null, matches: [], players: [], mine: {}, bonus: null, bonusAll: null, view: "tipp", filter: "open", openTips: {}, msg: "", preview: null, subs: [] };
const root = () => $("#tt-view");
const isAdmin = () => S.group && S.store && S.group.admin === S.store.uid;
const me = () => S.players.find((p) => p.uid === S.store.uid);
const rules = () => ({ ...DEFAULT_RULES, ...(S.group?.rules || {}) });
const started = (m) => m.locked || (m.start != null && m.start <= S.store.now());
const ready = (m) => m.p1 && m.p2;
const nameOf = (uid) => (S.players.find((p) => p.uid === uid) || {}).name || "?";
const bonusLocked = () => S.group?.bonusLock != null && S.group.bonusLock <= S.store.now();

function toast(t) { S.msg = t; render(); clearTimeout(toast.h); toast.h = setTimeout(() => { S.msg = ""; render(); }, 3500); }

async function boot() {
  root().innerHTML = `<p class="mu">Lädt …</p>`;
  try { S.store = await openStore(); }
  catch (e) { root().innerHTML = `<div class="card"><b>Anmeldung fehlgeschlagen.</b><p class="mu">${esc(e.message)}</p></div>`; return; }
  if (!S.store.uid) { render(); return; }
  const q = new URLSearchParams(location.search);
  const code = (q.get("g") || localStorage.getItem("l26-tipp-code") || "").toUpperCase();
  if (code) await openGroup(code, false); else render();
}

async function openGroup(code, push = true) {
  S.subs.forEach((f) => f && f()); S.subs = [];
  const g = await S.store.getGroup(code).catch(() => null);
  if (!g) { S.code = null; localStorage.removeItem("l26-tipp-code"); toast("Diese Tipprunde gibt es nicht. Prüf den Code."); return; }
  S.code = code; S.group = g;
  localStorage.setItem("l26-tipp-code", code);
  if (push) { const u = new URL(location.href); u.searchParams.set("g", code); history.replaceState(null, "", u); }
  S.subs.push(S.store.watchGroup(code, (x) => { S.group = x; loadBonusAll(); render(); }));
  S.subs.push(S.store.watchMatches(code, (l) => { S.matches = l.sort((a, b) => a.round - b.round || a.no - b.no); render(); }));
  S.subs.push(S.store.watchPlayers(code, (l) => { S.players = l; render(); }));
  S.mine = await S.store.getMine(code).catch(() => ({}));
  S.bonus = await S.store.getBonus(code).catch(() => null);
  render();
}

async function loadBonusAll() {
  if (!S.code || !bonusLocked() || S.bonusAll) return;
  S.bonusAll = await S.store.listBonus(S.code).catch(() => null);
  render();
}

/* ---------------------------- Ansichten --------------------------- */
const KEEP = ["tt-paste", "tt-odds", "tt-code", "tt-gname", "tt-myname", "tt-allstart"];
function render() {
  const v = root(); if (!v) return;
  // Nicht neu zeichnen, während jemand tippt – sonst geht die Eingabe verloren.
  const ae = document.activeElement;
  if (ae && v.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !ae.readOnly) {
    if (!render.wait) { render.wait = true; ae.addEventListener("blur", () => { render.wait = false; setTimeout(render, 0); }, { once: true }); }
    return;
  }
  const kept = {}; KEEP.forEach((id) => { const el = document.getElementById(id); if (el) kept[id] = el.value; });
  let h = S.msg ? `<div class="card tt-msg">${esc(S.msg)}</div>` : "";
  if (S.store && S.store.kind === "local") h += `<p class="mu">Testmodus: Daten liegen nur in diesem Browser.</p>`;
  if (!S.store.uid) h += viewLogin();
  else if (!S.code) h += viewStart();
  else if (!me()) h += viewJoin();
  else {
    const tabs = [["tipp", "Tippen"], ["rang", "Rangliste"], ["bonus", "Zusatzfragen"], ["regeln", "Regeln"]];
    if (isAdmin()) tabs.push(["admin", "Spielleiter"]);
    h += `<nav class="tt-nav">${tabs.map(([k, t]) => `<button data-act="view" data-v="${k}" class="${S.view === k ? "on" : ""}">${t}</button>`).join("")}</nav>`;
    h += ({ tipp: viewTipp, rang: viewRang, bonus: viewBonus, regeln: viewRegeln, admin: viewAdmin }[S.view] || viewTipp)();
  }
  v.innerHTML = h;
  for (const [id, val] of Object.entries(kept)) { const el = document.getElementById(id); if (el && !el.value) el.value = val; }
}

function viewLogin() {
  const inApp = /Instagram|FBAN|FBAV|Line\/|TikTok|Snapchat/i.test(navigator.userAgent);
  return `<div class="card"><h2>Anmelden</h2>
  <p>Melde dich mit deinem Google-Konto an. So bist du auf Handy und Laptop derselbe Mitspieler, und deine Tipps gehen nicht verloren.</p>
  <button class="b p big-btn" data-act="signin">Mit Google anmelden</button>
  <p class="mu">In der Rangliste erscheint nur der Name, den du selbst eingibst. Deine E-Mail-Adresse sehen die anderen nicht. Mehr dazu im <a href="../privacy-policy/">Datenschutz</a>.</p>
  ${inApp ? `<p class="wa">Du bist im Browser einer App (z. B. Instagram). Google erlaubt die Anmeldung dort nicht. Öffne den Link über „…“ → „Im Browser öffnen“.</p>` : ""}</div>`;
}

function viewStart() {
  return `<div class="grid">
  <div class="card"><h2>Tipprunde beitreten</h2>
    <p class="mu">Du hast einen Link oder Code bekommen? Gib den Code ein.</p>
    <div class="row"><input id="tt-code" maxlength="6" placeholder="Code, z. B. K7M2QD" autocapitalize="characters" style="text-transform:uppercase"><button class="b p" data-act="go">Öffnen</button></div></div>
  <div class="card"><h2>Neue Tipprunde</h2>
    <p class="mu">Du bist Spielleiter: Du trägst Partien, Quoten und Ergebnisse ein.</p>
    <div class="row"><input id="tt-gname" placeholder="Name, z. B. WM-Tippspiel 2027" style="flex:1"></div>
    <div class="row"><input id="tt-myname" placeholder="Dein Name" maxlength="24" value="${esc((S.store.userName || "").split(" ")[0])}" style="flex:1"><button class="b p" data-act="create">Erstellen</button></div></div>
  </div>`;
}

function viewJoin() {
  return `<div class="card"><h2>${esc(S.group.name)}</h2>
  <p>Mit welchem Namen spielst du mit?</p>
  <div class="row"><input id="tt-myname" maxlength="24" placeholder="Dein Name" value="${esc((S.store.userName || "").split(" ")[0])}" style="flex:1"><button class="b p" data-act="join">Mitspielen</button></div>
  <p class="mu">Ein Spitzname genügt. Name und Tipps sehen nur die Mitspieler dieser Runde, siehe <a href="../privacy-policy/">Datenschutz</a>.</p>
  <p class="mu">${S.players.length} ${S.players.length === 1 ? "Person spielt" : "Personen spielen"} schon mit.</p></div>`;
}

function scoreButtons(m, tip, locked) {
  const { a, b } = scoresFor(m.first);
  const so = scoreOdds(m, rules().exactCap);
  const btn = ([x, y]) => {
    const on = tip && tip[0] === x && tip[1] === y;
    const q = so ? `<small>${fmtPts(so[`${x}:${y}`])}</small>` : "";
    return `<button class="sb ${on ? "on" : ""}" ${locked ? "disabled" : ""} data-act="tip" data-m="${m.id}" data-s="${x}:${y}">${x}:${y}${q}</button>`;
  };
  return `<div class="sbs"><div>${a.map(btn).join("")}</div><div>${b.map(btn).join("")}</div></div>`;
}

function matchCard(m) {
  const tip = S.mine[m.id];
  const locked = started(m);
  const done = m.r1 != null;
  const p = done ? points(m, tip || (m.tips || {})[S.store.uid], rules()) : null;
  const win = done ? (m.r1 > m.r2 ? 1 : 2) : 0;
  let h = `<div class="tm ${done ? "done" : locked ? "live" : ""}">
    <div class="tmh"><span class="mu">${esc(roundOf(m.round).name)} · First to ${m.first}</span><span class="mu">${done ? "Beendet" : locked ? "Läuft · Tipps gesperrt" : fmtWhen(m.start)}</span></div>
    <div class="tmp">
      <div class="pn ${win === 1 ? "w" : ""}">${esc(m.p1)}<span class="od">${fmtOdd(m.o1)}</span></div>
      <div class="res tn">${done ? `${m.r1}:${m.r2}` : "vs"}</div>
      <div class="pn r ${win === 2 ? "w" : ""}"><span class="od">${fmtOdd(m.o2)}</span>${esc(m.p2)}</div>
    </div>`;
  if (!locked) h += scoreButtons(m, tip, false);
  else {
    h += `<div class="tmf"><span>Dein Tipp: <b class="tn">${tip ? tip.join(":") : "–"}</b></span>`;
    if (p) h += `<span class="pts ${p.pts > 0 ? "plus" : ""}">${p.pts > 0 ? "+" + fmtPts(p.pts) : "0"} Pkt${p.exact ? " · exakt" : ""}</span>`;
    h += `<button class="b sm" data-act="others" data-m="${m.id}">${S.openTips[m.id] ? "Tipps ausblenden" : "Tipps der anderen"}</button></div>`;
    const ot = S.openTips[m.id];
    if (ot) {
      const rows = Object.entries(ot === true ? {} : ot).sort((x, y) => nameOf(x[0]).localeCompare(nameOf(y[0])));
      h += `<div class="ot">${ot === true ? `<span class="mu">Lädt …</span>` : rows.length ? rows.map(([u, t]) => {
        const pp = done ? points(m, t, rules()) : null;
        return `<span class="chip ${pp && pp.pts > 0 ? "ok" : ""}">${esc(nameOf(u))} <b class="tn">${t.join(":")}</b>${pp && pp.pts > 0 ? ` +${fmtPts(pp.pts)}` : ""}</span>`;
      }).join("") : `<span class="mu">Keine Tipps.</span>`}</div>`;
    }
  }
  return h + `</div>`;
}

function viewTipp() {
  const list = S.matches.filter(ready);
  if (!list.length) return `<div class="card"><p>Noch keine Partien.${isAdmin() ? " Trag sie unter „Spielleiter“ ein." : " Der Spielleiter trägt sie bald ein."}</p></div>`;
  const open = list.filter((m) => !started(m));
  const live = list.filter((m) => started(m) && m.r1 == null);
  const done = list.filter((m) => m.r1 != null).reverse();
  const missing = open.filter((m) => !S.mine[m.id]).length;
  const byTime = (a, b) => (a.start ?? 9e15) - (b.start ?? 9e15) || a.round - b.round || a.no - b.no;
  let h = `<div class="seg">${[["open", `Offen (${open.length})`], ["live", `Läuft (${live.length})`], ["done", `Beendet (${done.length})`]].map(([k, t]) => `<button class="b sm ${S.filter === k ? "p" : ""}" data-act="filter" data-f="${k}">${t}</button>`).join("")}</div>`;
  if (S.filter === "open" && missing) h += `<p class="wa">${missing} ${missing === 1 ? "Partie" : "Partien"} noch ohne Tipp.</p>`;
  const show = { open: open.sort(byTime), live: live.sort(byTime), done }[S.filter];
  h += show.length ? `<div class="card">${show.map(matchCard).join("")}</div>` : `<div class="card"><p class="mu">Hier ist gerade nichts.</p></div>`;
  return h;
}

function standings() {
  const R = rules();
  const tab = S.players.map((p) => ({ uid: p.uid, name: p.name, pts: 0, win: 0, exact: 0, tips: 0, bonus: 0 }));
  const by = Object.fromEntries(tab.map((x) => [x.uid, x]));
  for (const m of S.matches) {
    if (m.r1 == null || !m.tips) continue;
    for (const [u, t] of Object.entries(m.tips)) {
      const x = by[u]; if (!x) continue;
      const p = points(m, t, R); x.tips++;
      if (p && p.win) { x.pts += p.pts; x.win++; if (p.exact) x.exact++; }
    }
  }
  const br = S.group?.bonusResult;
  if (br && S.bonusAll) for (const b of S.bonusAll) {
    const x = by[b.uid]; if (!x) continue;
    if (br.champ && b.champ === br.champ) x.bonus += bonusPts("champ", b.champ);
    if (br.most180 && b.most180 === br.most180) x.bonus += bonusPts("most180", b.most180);
    if (br.nine != null && b.nine === br.nine) x.bonus += R.nine;
  }
  tab.forEach((x) => (x.pts += x.bonus));
  return tab.sort((a, b) => b.pts - a.pts || b.exact - a.exact || a.name.localeCompare(b.name));
}

function viewRang() {
  const t = standings();
  let rank = 0, prev = null;
  const rows = t.map((x, i) => { if (x.pts !== prev) { rank = i + 1; prev = x.pts; } return `<tr class="${x.uid === S.store.uid ? "q" : ""}"><td>${rank}.</td><td class="l">${esc(x.name)}</td><td><b>${fmtPts(x.pts)}</b></td><td>${x.win}</td><td>${x.exact}</td><td>${x.bonus ? fmtPts(x.bonus) : "–"}</td></tr>`; }).join("");
  return `<div class="card"><h2>Rangliste</h2><div class="sc"><table><thead><tr><th>#</th><th class="l">Name</th><th>Punkte</th><th>Sieger richtig</th><th>Exakt</th><th>Zusatz</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="mu">Gleichstand: mehr exakte Ergebnisse liegt vorne.</p></div>`;
}

/* Punkte für Weltmeister / meiste 180er: Quote, gedeckelt; ohne Quote fester Wert */
function bonusOdd(kind, name) { return (S.group?.bonusOdds?.[kind] || {})[name] ?? null; }
function bonusPts(kind, name) {
  const R = rules(), o = bonusOdd(kind, name);
  if (o == null) return R[kind];
  return Math.min(o, kind === "champ" ? R.champCap : R.most180Cap);
}

function allPlayers() {
  const s = new Set();
  S.matches.filter((m) => m.round === 1).forEach((m) => { if (m.p1) s.add(m.p1); if (m.p2) s.add(m.p2); });
  if (!s.size) S.matches.forEach((m) => { if (m.p1) s.add(m.p1); if (m.p2) s.add(m.p2); });
  return [...s].sort((a, b) => a.localeCompare(b));
}

function viewBonus() {
  const R = rules(), b = S.bonus || {}, locked = bonusLocked(), names = allPlayers();
  const sel = (id, val, kind) => {
    const list = [...names].sort((a, b) => (bonusOdd(kind, a) ?? 9e9) - (bonusOdd(kind, b) ?? 9e9) || a.localeCompare(b));
    return `<select id="${id}" ${locked ? "disabled" : ""}><option value="">– wählen –</option>${list.map((n) => { const o = bonusOdd(kind, n); return `<option value="${esc(n)}" ${n === val ? "selected" : ""}>${esc(n)}${o != null ? ` · ${fmtOdd(o)} → ${fmtPts(bonusPts(kind, n))} Pkt` : ""}</option>`; }).join("")}</select>`;
  };
  let h = `<div class="card"><h2>Zusatzfragen</h2>
  <p class="mu">${locked ? "Die Zusatzfragen sind gesperrt." : S.group.bonusLock ? `Tippbar bis ${fmtWhen(S.group.bonusLock)}.` : "Tippbar bis zum Start des Turniers."}</p>
  <div class="bq"><label>Wer wird Weltmeister? <span class="mu">${S.group.bonusOdds?.champ ? `Punkte = Quote, höchstens ${fmtPts(R.champCap)}` : `${fmtPts(R.champ)} Pkt`}</span></label>${sel("tt-champ", b.champ, "champ")}</div>
  <div class="bq"><label>Wer wirft die meisten 180er? <span class="mu">${S.group.bonusOdds?.most180 ? `Punkte = Quote, höchstens ${fmtPts(R.most180Cap)}` : `${fmtPts(R.most180)} Pkt`}</span></label>${sel("tt-180", b.most180, "most180")}</div>
  <div class="bq"><label>Gibt es einen 9-Darter? <span class="mu">${fmtPts(R.nine)} Pkt</span></label>
    <select id="tt-nine" ${locked ? "disabled" : ""}><option value="">– wählen –</option><option value="1" ${b.nine === true ? "selected" : ""}>Ja</option><option value="0" ${b.nine === false ? "selected" : ""}>Nein</option></select></div>
  ${locked ? "" : `<button class="b p" data-act="savebonus">Speichern</button>`}</div>`;
  if (locked && S.bonusAll) {
    const br = S.group.bonusResult || {};
    h += `<div class="card"><h2>Alle Antworten</h2><div class="sc"><table><thead><tr><th class="l">Name</th><th class="l">Weltmeister</th><th class="l">Meiste 180er</th><th>9-Darter</th></tr></thead><tbody>${S.bonusAll.map((x) => `<tr><td class="l">${esc(nameOf(x.uid))}</td><td class="l ${br.champ && x.champ === br.champ ? "ac" : ""}">${esc(x.champ || "–")}</td><td class="l ${br.most180 && x.most180 === br.most180 ? "ac" : ""}">${esc(x.most180 || "–")}</td><td>${x.nine == null ? "–" : x.nine ? "Ja" : "Nein"}</td></tr>`).join("")}</tbody></table></div></div>`;
  }
  return h;
}

function viewRegeln() {
  const R = rules();
  return `<div class="card"><h2>So gibt es Punkte</h2>
  <ul class="rl">
    <li>Pro Partie tippst du das Satzergebnis, zum Beispiel 3:1. Damit tippst du auch den Sieger.</li>
    <li><b>Richtiger Sieger:</b> du bekommst die Siegquote als Punkte. Tippst du richtig auf den Aussenseiter mit Quote 3,50, gibt es 3,5 Punkte, beim Favoriten mit 1,20 nur 1,2.</li>
    <li><b>Exaktes Ergebnis:</b> statt der Siegquote bekommst du die Ergebnisquote. Sie steht klein unter jedem Ergebnis, zum Beispiel 3:1 · 4,4. Je unwahrscheinlicher das Ergebnis, desto mehr Punkte${R.exactCap ? `, höchstens ${fmtPts(R.exactCap)}` : ""}.</li>
    <li>Die Ergebnisquoten werden aus den Siegquoten berechnet: Wer als Favorit gilt, gewinnt auch die einzelnen Sätze eher.</li>
    <li>Fehlt bei einer Partie die Quote, zählt ein richtiger Sieger ${fmtPts(R.fallback)} Pkt, ein exaktes Ergebnis ${fmtPts(R.fallback + R.exact)} Pkt.</li>
    <li>Es zählt die Quote, die bei Spielbeginn eingetragen ist.</li>
    <li>Tippen geht bis zum Spielbeginn. Danach sind die Tipps gesperrt, und erst dann siehst du die Tipps der anderen.</li>
    <li><b>Zusatzfragen:</b> Beim Weltmeister und bei den meisten 180ern gibt es die Quote des getippten Spielers als Punkte, höchstens ${fmtPts(R.champCap)} beziehungsweise ${fmtPts(R.most180Cap)}. Ohne Quote gibt es ${fmtPts(R.champ)} beziehungsweise ${fmtPts(R.most180)} Pkt. 9-Darter ja/nein: ${fmtPts(R.nine)} Pkt.</li>
    <li>Gleichstand in der Rangliste: mehr exakte Ergebnisse liegt vorne.</li>
  </ul></div>
  <div class="card"><h2>Einladen</h2><p class="mu">Schick diesen Link an deine Freunde:</p>
  <div class="row"><input readonly id="tt-link" value="${esc(inviteLink())}" style="flex:1"><button class="b" data-act="copy">Kopieren</button></div>
  <p class="mu">Code: <b class="tn">${esc(S.code)}</b></p></div>
  <p class="mu ctr"><button class="b sm" data-act="signout">Abmelden</button></p>`;
}

function inviteLink() { const u = new URL(location.href); u.search = "?g=" + S.code; u.hash = ""; return u.toString(); }

/* ---------------------------- Spielleiter ------------------------- */
function viewAdmin() {
  const R = rules();
  let h = `<div class="card"><h2>Einladen</h2>
  <div class="row"><input readonly id="tt-link" value="${esc(inviteLink())}" style="flex:1"><button class="b" data-act="copy">Kopieren</button></div>
  <p class="mu">${S.players.length} Mitspieler</p>
  <div class="ot">${S.players.map((p) => `<span class="chip">${esc(p.name)}${p.uid === S.store.uid ? "" : ` <button class="x" title="Entfernen" data-act="kick" data-u="${p.uid}">×</button>`}</span>`).join("")}</div></div>`;

  h += `<details class="card"${S.matches.length ? "" : " open"}><summary><b>Partien einfügen</b></summary>
  <p class="mu">Kopier die Paarungen der 1. Runde in der Reihenfolge des Turnierbaums, eine Partie pro Zeile, zum Beispiel <code>Littler – Gegner 1,15 5,50</code>. Datum- und Uhrzeitzeilen werden erkannt. Bei 64 Partien baut die Seite den ganzen WM-Turnierbaum.</p>
  <textarea id="tt-paste" rows="8" placeholder="Fr, 11.12.2026&#10;20:00 Luke Littler – Max Mustermann 1,05 9,00"></textarea>
  <div class="row"><button class="b" data-act="parse">Vorschau</button></div>`;
  if (S.preview) {
    const p = S.preview;
    h += `<p><b>${p.length} Partien erkannt.</b> ${p.length === 64 ? "Daraus wird der ganze Turnierbaum (127 Partien)." : "Sie kommen als einzelne Partien in die gewählte Runde."}</p>
    <div class="sc"><table><thead><tr><th>#</th><th class="l">Spieler 1</th><th>Q1</th><th class="l">Spieler 2</th><th>Q2</th><th>Beginn</th></tr></thead><tbody>${p.map((m, i) => `<tr><td>${i + 1}</td><td class="l">${esc(m.p1)}</td><td>${fmtOdd(m.o1)}</td><td class="l">${esc(m.p2)}</td><td>${fmtOdd(m.o2)}</td><td>${m.start ? fmtWhen(m.start) : "–"}</td></tr>`).join("")}</tbody></table></div>
    <div class="row">${p.length === 64 ? `<button class="b p" data-act="import" data-mode="bracket">Turnierbaum anlegen</button>` : ""}
    <label>Runde <select id="tt-round">${WM.map((x) => `<option value="${x.r}">${x.name}</option>`).join("")}</select></label>
    <button class="b ${p.length === 64 ? "" : "p"}" data-act="import" data-mode="add">Als einzelne Partien anlegen</button>
    <button class="b" data-act="unpreview">Verwerfen</button></div>
    ${S.matches.length && p.length === 64 ? `<p class="wa">Achtung: Der Turnierbaum ersetzt alle bisherigen Partien samt Tipps.</p>` : ""}`;
  }
  h += `</details>`;

  if (S.matches.length) {
    h += `<details class="card"${S.oddsPreview ? " open" : ""}><summary><b>Quoten und Zeiten einfügen</b></summary>
    <p class="mu">Kopier eine Liste mit Quoten hinein, eine Partie pro Zeile, zum Beispiel <code>Littler – Kist 1,05 11,00</code>. Die Seite findet die Partie über die Namen, auch wenn die Spieler vertauscht sind. Steht eine Uhrzeit dabei (und darüber eine Datumszeile), wird auch der Beginn übernommen.</p>
    <textarea id="tt-odds" rows="8" placeholder="Fr, 11.12.2026&#10;20:00 Luke Littler – Christian Kist 1,05 11,00"></textarea>
    <div class="row"><button class="b" data-act="oddsparse">Vorschau</button></div>`;
    if (S.oddsPreview) {
      const o = S.oddsPreview;
      h += `<p><b>${o.hit.length} Partien zugeordnet</b>${o.miss.length ? `, <span class="wa">${o.miss.length} nicht gefunden</span>` : ""}.</p>
      <div class="sc"><table><thead><tr><th class="l">Partie</th><th>Q1</th><th>Q2</th><th>Beginn</th></tr></thead><tbody>${o.hit.map((x) => `<tr><td class="l">${esc(x.m.p1)} – ${esc(x.m.p2)}</td><td>${fmtOdd(x.o1)}</td><td>${fmtOdd(x.o2)}</td><td>${x.start ? fmtWhen(x.start) : "–"}</td></tr>`).join("")}</tbody></table></div>
      ${o.miss.length ? `<p class="wa">Nicht gefunden: ${o.miss.map((x) => esc(x.p1 + " – " + x.p2)).join("; ")}</p>` : ""}
      <div class="row"><button class="b p" data-act="oddsapply">Übernehmen</button><button class="b" data-act="oddsdrop">Verwerfen</button></div>`;
    }
    h += `</details>`;
  }

  h += `<details class="card"><summary><b>Regeln und Zusatzfragen</b></summary>
  <div class="grid2">
    <label>Ergebnisquote höchstens (leer = ohne Grenze) <input class="n" id="tt-r-exactcap" value="${R.exactCap ?? ""}"></label>
    <label>Bonus exakt ohne Quote <input class="n" id="tt-r-exact" value="${R.exact}"></label>
    <label>Punkte ohne Quote <input class="n" id="tt-r-fallback" value="${R.fallback}"></label>
    <label>Weltmeister <input class="n" id="tt-r-champ" value="${R.champ}"></label>
    <label>Meiste 180er <input class="n" id="tt-r-most180" value="${R.most180}"></label>
    <label>9-Darter <input class="n" id="tt-r-nine" value="${R.nine}"></label>
    <label>Weltmeister höchstens <input class="n" id="tt-r-champcap" value="${R.champCap}"></label>
    <label>Meiste 180er höchstens <input class="n" id="tt-r-180cap" value="${R.most180Cap}"></label>
    <label>Zusatzfragen tippbar bis <input type="datetime-local" id="tt-block" value="${toLocalInput(S.group.bonusLock)}"></label>
  </div>
  <button class="b p" data-act="saverules">Regeln speichern</button>
  <h3 class="sub">Quoten für die Zusatzfragen</h3>
  <p class="mu">Ein Spieler pro Zeile mit Quote, zum Beispiel <code>Luke Littler 2,20</code>. Namen werden den Spielern der Auslosung zugeordnet.</p>
  <div class="grid2"><label style="flex-direction:column;align-items:stretch">Weltmeister<textarea id="tt-bo-champ" rows="6">${esc(oddsText("champ"))}</textarea></label>
  <label style="flex-direction:column;align-items:stretch">Meiste 180er<textarea id="tt-bo-180" rows="6">${esc(oddsText("most180"))}</textarea></label></div>
  <button class="b" data-act="savebonusodds">Quoten speichern</button>
  <h3 class="sub">Auflösung der Zusatzfragen</h3>
  <div class="grid2">
    <label>Weltmeister <select id="tt-res-champ"><option value="">–</option>${allPlayers().map((n) => `<option ${S.group.bonusResult?.champ === n ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
    <label>Meiste 180er <select id="tt-res-180"><option value="">–</option>${allPlayers().map((n) => `<option ${S.group.bonusResult?.most180 === n ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
    <label>9-Darter <select id="tt-res-nine"><option value="">–</option><option value="1" ${S.group.bonusResult?.nine === true ? "selected" : ""}>Ja</option><option value="0" ${S.group.bonusResult?.nine === false ? "selected" : ""}>Nein</option></select></label>
  </div>
  <button class="b" data-act="savebonusres">Auflösung speichern</button></details>`;

  if (S.matches.length) {
    const rounds = [...new Set(S.matches.map((m) => m.round))];
    h += `<div class="card"><h2>Partien, Quoten und Ergebnisse</h2>
    <p class="mu">Quoten und Beginn werden beim Verlassen des Feldes gespeichert. Ein Klick auf ein Ergebnis trägt es ein und sperrt die Tipps.</p>
    <div class="seg">${rounds.map((r) => `<button class="b sm ${S.adminRound === r ? "p" : ""}" data-act="around" data-r="${r}">${esc(roundOf(r).name)}</button>`).join("")}</div>`;
    const r = S.adminRound ?? rounds.find((x) => S.matches.some((m) => m.round === x && m.r1 == null && ready(m))) ?? rounds[0];
    S.adminRound = r;
    h += `<div class="row"><label>Beginn für alle offenen Partien dieser Runde <input type="datetime-local" id="tt-allstart"></label><button class="b sm" data-act="allstart">Setzen</button></div>`;
    for (const m of S.matches.filter((x) => x.round === r)) h += adminRow(m);
    h += `</div>`;
  }
  return h;
}

function oddsText(kind) {
  const o = S.group?.bonusOdds?.[kind] || {};
  return Object.entries(o).sort((a, b) => a[1] - b[1]).map(([n, q]) => `${n} ${fmtOdd(q)}`).join("\n");
}
function parseBonusOdds(text, names) {
  const out = {}, miss = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^(.*?)[\s:|\t-]+(\d{1,4}(?:[.,]\d{1,2})?)\s*$/);
    if (!m) continue;
    const name = m[1].replace(/\(\s*\d+\s*\)/g, "").trim(), q = num(m[2]);
    const hit = names.find((n) => sameName(n, name)) || names.filter((n) => norm(n).split(" ").pop() === norm(name).split(" ").pop()).find((_, i, a) => a.length === 1);
    if (hit && q) out[hit] = q; else miss.push(name);
  }
  return { out, miss };
}

function adminRow(m) {
  const done = m.r1 != null, { a, b } = scoresFor(m.first);
  const res = [...a, ...b].map(([x, y]) => `<button class="sb ${done && m.r1 === x && m.r2 === y ? "on" : ""}" ${ready(m) ? "" : "disabled"} data-act="result" data-m="${m.id}" data-s="${x}:${y}">${x}:${y}</button>`).join("");
  return `<div class="am ${done ? "done" : ""}">
    <div class="amh"><b class="tn">${m.no}.</b> <span>${esc(m.p1 || "offen")}</span> <span class="mu">vs</span> <span>${esc(m.p2 || "offen")}</span>
    <span class="mu">${started(m) ? (done ? "beendet" : "gesperrt") : ""}</span></div>
    <div class="row">
      <label>Q1 <input class="n" data-f="o1" data-m="${m.id}" value="${m.o1 ?? ""}" ${started(m) ? "disabled" : ""}></label>
      <label>Q2 <input class="n" data-f="o2" data-m="${m.id}" value="${m.o2 ?? ""}" ${started(m) ? "disabled" : ""}></label>
      <label>Beginn <input type="datetime-local" data-f="start" data-m="${m.id}" value="${toLocalInput(m.start)}" ${done ? "disabled" : ""}></label>
      ${!started(m) && ready(m) ? `<button class="b sm" data-act="lock" data-m="${m.id}">Jetzt sperren</button>` : ""}
      ${done ? `<button class="b sm warn" data-act="undo" data-m="${m.id}">Ergebnis löschen</button>` : ""}
    </div>
    <div class="sbs res">${res}</div></div>`;
}

/* ---------------------------- Aktionen ---------------------------- */
async function act(e) {
  const t = e.target.closest("[data-act]"); if (!t) return;
  const a = t.dataset.act, st = S.store, code = S.code;
  try {
    if (a === "signin") { await st.signIn(); location.reload(); return; }
    else if (a === "signout") { await st.signOut(); localStorage.removeItem("l26-tipp-code"); location.reload(); return; }
    else if (a === "view") { S.view = t.dataset.v; render(); }
    else if (a === "filter") { S.filter = t.dataset.f; render(); }
    else if (a === "go") { const c = $("#tt-code").value.trim().toUpperCase(); if (c) await openGroup(c); }
    else if (a === "create") {
      const name = $("#tt-gname").value.trim() || "Tipprunde", my = $("#tt-myname").value.trim();
      if (!my) return toast("Gib deinen Namen ein.");
      const c = newCode();
      await st.createGroup(c, { name, rules: DEFAULT_RULES, bonusLock: null });
      await openGroup(c);
      await st.join(c, my.slice(0, 24));
      S.view = "admin"; render();
    }
    else if (a === "join") {
      const my = $("#tt-myname").value.trim();
      if (!my) return toast("Gib deinen Namen ein.");
      if (S.players.some((p) => p.name.toLowerCase() === my.toLowerCase())) return toast("Diesen Namen gibt es schon in der Runde.");
      await st.join(code, my.slice(0, 24));
    }
    else if (a === "tip") {
      const m = S.matches.find((x) => x.id === t.dataset.m);
      if (started(m)) return toast("Diese Partie hat schon begonnen.");
      const [s1, s2] = t.dataset.s.split(":").map(Number);
      S.mine[m.id] = [s1, s2]; render();
      await st.setTip(code, m.id, s1, s2);
    }
    else if (a === "others") {
      const id = t.dataset.m;
      if (S.openTips[id]) { delete S.openTips[id]; render(); return; }
      const m = S.matches.find((x) => x.id === id);
      if (m.tips) { S.openTips[id] = m.tips; render(); return; }
      S.openTips[id] = true; render();
      S.openTips[id] = await st.listTips(code, id); render();
    }
    else if (a === "savebonus") {
      const nine = $("#tt-nine").value;
      S.bonus = { champ: $("#tt-champ").value || null, most180: $("#tt-180").value || null, nine: nine === "" ? null : nine === "1" };
      await st.setBonus(code, S.bonus); toast("Gespeichert.");
    }
    else if (a === "copy") { const i = $("#tt-link"); i.select(); await navigator.clipboard.writeText(i.value).catch(() => document.execCommand("copy")); toast("Link kopiert."); }
    else if (a === "parse") { S.preview = parsePairings($("#tt-paste").value); if (!S.preview.length) { S.preview = null; toast("Keine Partien erkannt. Eine Partie pro Zeile, Spieler mit „-“ getrennt."); } else render(); }
    else if (a === "oddsparse") {
      const rows = parsePairings($("#tt-odds").value);
      if (!rows.length) return toast("Keine Partien erkannt. Eine Partie pro Zeile, Spieler mit „-“ getrennt.");
      S.oddsPreview = matchOdds(rows, S.matches); render();
    }
    else if (a === "oddsdrop") { S.oddsPreview = null; render(); }
    else if (a === "oddsapply") {
      const p = {};
      for (const x of S.oddsPreview.hit) {
        if (started(x.m)) continue;
        const q = {};
        if (x.o1 != null) q.o1 = x.o1;
        if (x.o2 != null) q.o2 = x.o2;
        if (x.start != null) q.start = x.start;
        if (Object.keys(q).length) p[x.m.id] = q;
      }
      await st.updateMatches(code, p);
      S.oddsPreview = null; toast(`${Object.keys(p).length} Partien aktualisiert.`);
    }
    else if (a === "unpreview") { S.preview = null; render(); }
    else if (a === "import") {
      if (t.dataset.mode === "bracket") {
        if (S.matches.length && !confirmInline(t, "Wirklich ersetzen?")) return;
        if (S.matches.length) await st.deleteMatches(code, S.matches.map((m) => m.id));
        await st.putMatches(code, buildBracket(S.preview));
      } else {
        const r = +$("#tt-round").value, first = roundOf(r).first;
        const used = S.matches.filter((m) => m.round === r).map((m) => m.no);
        let no = used.length ? Math.max(...used) : 0;
        await st.putMatches(code, S.preview.map((p) => ({ id: `r${r}-x${Date.now().toString(36)}${++no}`, round: r, no, first, p1: p.p1, p2: p.p2, o1: p.o1, o2: p.o2, start: p.start, r1: null, r2: null, locked: false, next: null, slot: 1 })));
      }
      S.preview = null; toast("Partien angelegt.");
    }
    else if (a === "saverules") {
      const g = (id, d) => num($(id).value) ?? d;
      const R = { exact: g("#tt-r-exact", 0), exactCap: g("#tt-r-exactcap", null), fallback: g("#tt-r-fallback", 1), champ: g("#tt-r-champ", 0), most180: g("#tt-r-most180", 0), nine: g("#tt-r-nine", 0), champCap: g("#tt-r-champcap", 50), most180Cap: g("#tt-r-180cap", 30) };
      await st.updateGroup(code, { rules: R, bonusLock: fromLocalInput($("#tt-block").value) }); toast("Regeln gespeichert.");
    }
    else if (a === "savebonusodds") {
      const names = allPlayers();
      const c = parseBonusOdds($("#tt-bo-champ").value, names), f = parseBonusOdds($("#tt-bo-180").value, names);
      await st.updateGroup(code, { bonusOdds: { champ: c.out, most180: f.out } });
      const miss = [...c.miss, ...f.miss];
      toast(`${Object.keys(c.out).length + Object.keys(f.out).length} Quoten gespeichert.${miss.length ? " Nicht gefunden: " + miss.join(", ") : ""}`);
    }
    else if (a === "savebonusres") {
      const n = $("#tt-res-nine").value;
      await st.updateGroup(code, { bonusResult: { champ: $("#tt-res-champ").value || null, most180: $("#tt-res-180").value || null, nine: n === "" ? null : n === "1" } });
      toast("Auflösung gespeichert.");
    }
    else if (a === "around") { S.adminRound = +t.dataset.r; render(); }
    else if (a === "allstart") {
      const v = fromLocalInput($("#tt-allstart").value); if (!v) return toast("Wähl Datum und Uhrzeit.");
      const p = {}; S.matches.filter((m) => m.round === S.adminRound && !started(m)).forEach((m) => (p[m.id] = { start: v }));
      await st.updateMatches(code, p); toast("Beginn gesetzt.");
    }
    else if (a === "kick") {
      if (!confirmInline(t, "Wirklich?")) return;
      await st.removePlayer(code, t.dataset.u); toast("Mitspieler entfernt.");
    }
    else if (a === "lock") { await st.updateMatches(code, { [t.dataset.m]: { locked: true } }); }
    else if (a === "result") { await setResult(t.dataset.m, t.dataset.s.split(":").map(Number)); }
    else if (a === "undo") { await undoResult(t.dataset.m); }
  } catch (err) { console.error(err); toast("Das hat nicht geklappt: " + (err.message || err)); }
}

function confirmInline(btn, q) {
  if (btn.dataset.sure) return true;
  btn.dataset.sure = "1"; btn.textContent = q; btn.classList.add("warn");
  return false;
}

async function setResult(id, [r1, r2]) {
  const st = S.store, code = S.code, m = S.matches.find((x) => x.id === id);
  if (!m.locked) await st.updateMatches(code, { [id]: { locked: true } });
  const tips = await st.listTips(code, id);
  const patch = { [id]: { r1, r2, locked: true, tips } };
  if (m.next) {
    const n = S.matches.find((x) => x.id === m.next);
    if (n && n.r1 == null && !started(n)) patch[n.id] = { ["p" + m.slot]: r1 > r2 ? m.p1 : m.p2 };
  }
  await st.updateMatches(code, patch);
  toast(`${m.p1} ${r1}:${r2} ${m.p2} eingetragen.`);
}

async function undoResult(id) {
  const m = S.matches.find((x) => x.id === id);
  const patch = { [id]: { r1: null, r2: null } };
  if (m.next) {
    const n = S.matches.find((x) => x.id === m.next);
    if (n && n.r1 == null && !started(n)) patch[n.id] = { ["p" + m.slot]: "" };
  }
  await S.store.updateMatches(S.code, patch);
}

async function change(e) {
  const t = e.target; if (!t.dataset.f || !t.dataset.m) return;
  const f = t.dataset.f, v = f === "start" ? fromLocalInput(t.value) : num(t.value);
  try { await S.store.updateMatches(S.code, { [t.dataset.m]: { [f]: v } }); }
  catch (err) { toast("Speichern fehlgeschlagen: " + err.message); }
}

document.addEventListener("click", act);
document.addEventListener("change", change);
boot();
