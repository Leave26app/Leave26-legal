// Leave26 Tippspiel – Tipprunde mit Quoten für Darts-Turniere (WM).
import { openStore } from "./tipp-store.js?v=20261208-1840";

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
const PAGE_VERSION = "29.12. 21:30";
const DEFAULT_RULES = { exact: 1, exactCap: null, fallback: 1.5, champ: 10, sf: 3, nine: 3 };
const NINE = [["0", "Keiner"], ["1", "Genau einer"], ["2+", "Zwei oder mehr"]];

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
/* Alle Spieler der 1. Runde, aus denen eine Partie im Turnierbaum entsteht */
function subtree(m, all = S.matches) {
  if (m.round === 1) return [m.p1, m.p2].filter(Boolean);
  return all.filter((x) => x.next === m.id).flatMap((x) => subtree(x, all));
}
/* Zeile wie "Littler / Kist – Kuivenhoven / Sevada": Partie über die Spieler der 1. Runde finden */
function matchByTree(r, matches) {
  const names = [...r.p1.split("/"), ...r.p2.split("/")].map((x) => x.trim()).filter(Boolean);
  return S.matches.find((m) => m.round > 1 && m.r1 == null && matches.includes(m) && (() => {
    const t = subtree(m); return t.length === names.length && names.every((n) => t.some((p) => sameName(p, n)));
  })());
}
function matchOdds(rows, matches) {
  const hit = [], miss = [];
  for (const r of rows) {
    if (r.p1.includes("/") || r.p2.includes("/")) {
      const m = matchByTree(r, matches);
      if (m) hit.push({ m, o1: r.o1, o2: r.o2, start: r.start, tree: true }); else miss.push(r);
      continue;
    }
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
const S = { playersLoaded: false, ovTips: {}, ovRound: null, rangRound: 0, store: null, code: null, group: null, matches: [], players: [], mine: {}, bonus: null, bonusAll: null, view: "tipp", filter: "open", openTips: {}, msg: "", preview: null, subs: [] };
const root = () => $("#tt-view");
const isAdmin = () => S.group && S.store && S.group.admin === S.store.uid;
const isPlayer = () => !!(S.store && S.players.some((p) => p.uid === S.store.uid));
const me = () => S.players.find((p) => p.uid === S.store.uid);
const rules = () => ({ ...DEFAULT_RULES, ...(S.group?.rules || {}) });
const started = (m) => m.locked || (m.start != null && m.start <= S.store.now());
const ready = (m) => m.p1 && m.p2;
// Nach Spielbeginn ändern sich Tipps nur noch durch Nachträge des Spielleiters.
const tipSig = (m) => (started(m) ? JSON.stringify(Object.entries(m.byAdmin || {}).sort()) : null);
const nameOf = (uid) => (S.players.find((p) => p.uid === uid) || {}).name || "?";
const bonusLocked = () => S.group?.bonusLock != null && S.group.bonusLock <= S.store.now();

function toast(t) { S.msg = t; render(); clearTimeout(toast.h); toast.h = setTimeout(() => { S.msg = ""; render(); }, 3500); }

async function boot() {
  root().innerHTML = `<p class="mu">Lädt …</p>`;
  try { S.store = await openStore(); }
  catch (e) { root().innerHTML = `<div class="card"><b>Anmeldung fehlgeschlagen.</b><p class="mu">${esc(e.message)}</p></div>`; return; }
  if (!S.store.uid) { render(); return; }
  const q = new URLSearchParams(location.search);
  S.myGroups = S.store.myGroups ? await S.store.myGroups().catch(() => ({})) : {};
  let code = (q.get("g") || (S.store.kind === "demo" ? S.store.demoCode : q.has("start") ? "" : localStorage.getItem("l26-tipp-code")) || "").toUpperCase();
  // Ohne Link: direkt in die zuletzt genutzte eigene Tipprunde.
  if (!code && !q.has("start")) code = lastGroup() || "";
  if (code) await openGroup(code, !q.get("g")); else render();
}

const tms = (t) => (t && t.toMillis ? t.toMillis() : +t || 0);
function lastGroup() {
  const e = Object.entries(S.myGroups || {});
  return e.length ? e.sort((a, b) => tms(b[1].t) - tms(a[1].t))[0][0] : null;
}
async function remember() {
  if (!S.code || !me() || S.remembered === S.code || !S.store.rememberGroup) return;
  S.remembered = S.code;
  const info = { name: S.group.name || S.code, admin: isAdmin() };
  S.myGroups = { ...(S.myGroups || {}), [S.code]: { ...info, t: Date.now() } };
  await S.store.rememberGroup(S.code, info).catch((e) => console.warn("Tipprunde nicht gemerkt", e));
}

async function openGroup(code, push = true) {
  S.subs.forEach((f) => f && f()); S.subs = [];
  const g = await S.store.getGroup(code).catch(() => null);
  if (!g) { S.code = null; localStorage.removeItem("l26-tipp-code"); toast("Diese Tipprunde gibt es nicht. Prüf den Code."); return; }
  S.code = code; S.group = g;
  S.players = []; S.matches = []; S.bonusAll = null; S.ovTips = {}; S.openTips = {}; S.preview = null; S.oddsPreview = null;
  if (S.store.kind !== "demo") localStorage.setItem("l26-tipp-code", code);
  if (push) { const u = new URL(location.href); u.searchParams.set("g", code); history.replaceState(null, "", u); }
  S.subs.push(S.store.watchGroup(code, (x) => {
    // Spielleiter hat zurückgesetzt oder Partien gelöscht: alles frisch laden.
    if (x && (x.mv || 0) !== (S.group?.mv || 0)) { S.group = x; openGroup(code, false); return; }
    S.group = x; loadBonusAll(); render();
  }));
  S.subs.push(S.store.watchMatches(code, (l) => { S.matches = l.sort((a, b) => a.round - b.round || a.no - b.no); render(); }));
  S.playersLoaded = false;
  S.subs.push(S.store.watchPlayers(code, (l) => { S.players = l; S.playersLoaded = true; remember(); render(); }));
  S.mine = await S.store.getMine(code).catch(() => ({}));
  S.bonus = await S.store.getBonus(code).catch(() => null);
  render();
  syncDone(code);
}
// Damit der Spielleiter auch ältere Tipps unter „Wer hat schon getippt?“ sieht: einmal nachziehen, nur wenn sich etwas geändert hat.
function syncDone(code) {
  if (!S.store.syncDone || !S.store.uid) return;
  const mids = Object.keys(S.mine || {}).sort(), bonus = !!(S.bonus && (S.bonus.champ || (S.bonus.sf || []).length || S.bonus.nine));
  if (!mids.length && !bonus) return;
  const K = `l26-ds:${code}:${S.store.uid}`, sig = mids.join(",") + "|" + bonus;
  try { if (localStorage.getItem(K) === sig) return; } catch (e) { /* egal */ }
  S.store.syncDone(code, mids, bonus).then(() => { try { localStorage.setItem(K, sig); } catch (e) { /* egal */ } }).catch((e) => console.warn("Tipp-Stand", e));
}

async function loadBonusAll() {
  if (!S.code || !bonusLocked() || S.bonusAll) return;
  S.bonusAll = await S.store.listBonus(S.code, S.group.bonusLock ?? null).catch(() => null);
  render();
}

/* ---------------------------- Ansichten --------------------------- */
const KEEP = ["tt-paste", "tt-odds", "tt-code", "tt-gname", "tt-mycode", "tt-myname", "tt-allstart"];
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
  if (S.store && S.store.kind === "demo") h += `<p class="wa">Demo mit 5 Testspielern, Stand Montag 14.12. nachts. Änderungen bleiben nur in diesem Browser und werden beim Neuladen zurückgesetzt.</p>`;
  if (!S.store.uid) h += viewLogin();
  else if (!S.code) h += viewStart();
  else if (!S.playersLoaded || !S.group) h += `<p class="mu">Lädt …</p>`;
  else if (!me()) h += viewJoin();
  else {
    h += ctxBar();
    const tabs = [["tipp", "Tippen"], ["ov", "Übersicht"], ["rang", "Rangliste"], ["bonus", "Zusatzfragen"], ["regeln", "Regeln"]];
    if (isAdmin()) tabs.push(["admin", "Spielleiter"]);
    h += `<nav class="tt-nav">${tabs.map(([k, t]) => `<button data-act="view" data-v="${k}" class="${S.view === k ? "on" : ""}">${t}</button>`).join("")}</nav>`;
    h += ({ tipp: viewTipp, ov: viewOverview, rang: viewRang, bonus: viewBonus, regeln: viewRegeln, admin: viewAdmin }[S.view] || viewTipp)();
  }
  v.innerHTML = h;
  for (const [id, val] of Object.entries(kept)) { const el = document.getElementById(id); if (el && !el.value) el.value = val; }
}

function ctxBar() {
  const others = Object.entries(S.myGroups || {}).filter(([k]) => k !== S.code);
  return `<div class="ctx"><div class="ctx-l"><span class="mu">Tipprunde</span><b>${esc(S.group.name || S.code)}</b><span class="mu">Code ${esc(S.code)} · du spielst als <b>${esc(me()?.name || "–")}</b>${isAdmin() ? " · Spielleiter" : ""}</span></div>
  ${others.length ? `<select class="ctx-sw" data-chg="switchto" aria-label="Tipprunde wechseln"><option value="">Wechseln …</option>${others.map(([k, x]) => `<option value="${esc(k)}">${esc(x.name || k)} (${esc(k)})</option>`).join("")}<option value="__new">Neue Tipprunde / Code eingeben</option></select>` : `<button class="b sm" data-act="switch">Wechseln</button>`}</div>`;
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
  const mine = Object.entries(S.myGroups || {}).sort((a, b) => tms(b[1].t) - tms(a[1].t));
  const list = mine.length ? `<div class="card"><h2>Deine Tipprunden</h2><div class="myg">${mine.map(([k, x]) => `<button class="b" data-act="open" data-c="${esc(k)}"><b>${esc(x.name || k)}</b><span class="mu">${esc(k)}${x.admin ? " · Spielleiter" : ""}</span></button>`).join("")}</div></div>` : "";
  return list + `<div class="grid">
  <div class="card"><h2>Tipprunde beitreten</h2>
    <p class="mu">Du hast einen Link oder Code bekommen? Gib den Code ein.</p>
    <div class="row"><input id="tt-code" maxlength="6" placeholder="Code, z. B. K7M2QD" autocapitalize="characters" style="text-transform:uppercase"><button class="b p" data-act="go">Öffnen</button></div></div>
  <div class="card"><h2>Neue Tipprunde</h2>
    <p class="mu">Du bist Spielleiter: Du trägst Partien, Quoten und Ergebnisse ein.</p>
    <div class="row"><input id="tt-gname" placeholder="Name, z. B. WM-Tippspiel 2027" style="flex:1"></div>
    <div class="row"><input id="tt-mycode" maxlength="6" placeholder="Eigener Code (optional), z. B. WM2027" autocapitalize="characters" style="flex:1;text-transform:uppercase"></div>
    <p class="mu">6 Zeichen, nur Buchstaben und Zahlen. Er steht später im Einladungslink. Ohne Eingabe wird ein Code erzeugt.</p>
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
    if (!done) h += scoreButtons(m, tip, true);
    h += `<div class="tmf"><span>Dein Tipp: <b class="tn">${tip ? tip.join(":") : "–"}</b></span>`;
    if (p) h += `<span class="pts ${p.pts > 0 ? "plus" : ""}">${p.pts > 0 ? "+" + fmtPts(p.pts) : "0"} Pkt${p.exact ? " · exakt" : ""}</span>`;
    h += `<button class="b sm" data-act="others" data-m="${m.id}">${S.openTips[m.id] ? "Tipps ausblenden" : "Tipps der anderen"}</button></div>`;
    const ot = S.openTips[m.id];
    if (m.tips || (ot && ot !== true)) h += tipDist(m, m.tips || ot);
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
  if (missing && isPlayer()) {
    const miss = open.filter((m) => !S.mine[m.id]).sort(byTime);
    const next = miss.find((m) => m.start != null), nextN = next ? miss.filter((m) => m.start === next.start).length : 0;
    h += `<div class="wa"><span>Dir ${missing === 1 ? "fehlt" : "fehlen"} noch <b>${missing} ${missing === 1 ? "Tipp" : "Tipps"}</b>.${next ? ` Nächster Tippschluss: <b>${fmtWhen(next.start)}</b>${nextN > 1 ? ` (${nextN} Partien)` : ""}.` : ""}</span>${S.filter === "open" && S.onlyMissing ? `<button class="b sm" data-act="onlymiss" data-v="0">Alle zeigen</button>` : `<button class="b sm p" data-act="onlymiss" data-v="1">Jetzt tippen</button>`}</div>`;
  }
  let openList = open.sort(byTime);
  if (S.onlyMissing) { openList = openList.filter((m) => !S.mine[m.id]); if (!missing) S.onlyMissing = false; }
  const show = { open: S.onlyMissing ? openList : open, live: live.sort(byTime), done }[S.filter];
  h += show.length ? `<div class="card">${show.map(matchCard).join("")}</div>` : `<div class="card"><p class="mu">Hier ist gerade nichts.</p></div>`;
  return h;
}

const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dayLabel = (k) => { const [y, mo, d] = k.split("-").map(Number); const dt = new Date(y, mo - 1, d); return `${DAYS[dt.getDay()]} ${d}.${mo}.`; };
/* Letzter Tag mit Ergebnissen (für Platz-Pfeile) */
function lastResultDay() { const ks = S.matches.filter((m) => m.r1 != null && m.start != null).map((m) => dayKey(m.start)).sort(); return ks.length ? ks[ks.length - 1] : null; }
function standings(round = 0, beforeDay = null) {
  const R = rules();
  const tab = S.players.map((p) => ({ uid: p.uid, name: p.name, pts: 0, win: 0, exact: 0, tips: 0, bonus: 0 }));
  const by = Object.fromEntries(tab.map((x) => [x.uid, x]));
  for (const m of S.matches) {
    if (m.r1 == null || !m.tips || (round && m.round !== round)) continue;
    if (beforeDay && (m.start == null || dayKey(m.start) >= beforeDay)) continue;
    for (const [u, t] of Object.entries(m.tips)) {
      const x = by[u]; if (!x) continue;
      const p = points(m, t, R); x.tips++;
      if (p && p.win) { x.pts += p.pts; x.win++; if (p.exact) x.exact++; }
    }
  }
  if (!round && !beforeDay && S.group?.bonusResult && S.bonusAll) for (const b of S.bonusAll) { const x = by[b.uid]; if (x) x.bonus += bonusScore(b); }
  tab.forEach((x) => (x.pts += x.bonus));
  return tab.sort((a, b) => b.pts - a.pts || b.exact - a.exact || a.name.localeCompare(b.name));
}
function viewRang() {
  const rounds = [...new Set(S.matches.filter((m) => m.r1 != null).map((m) => m.round))].sort((a, b) => a - b);
  const r = rounds.includes(S.rangRound) ? S.rangRound : 0;
  const t = standings(r);
  const ranks = (list) => { const o = {}; let rk = 0, pv = null; list.forEach((x, i) => { if (x.pts !== pv) { rk = i + 1; pv = x.pts; } o[x.uid] = rk; }); return o; };
  const ld = r ? null : lastResultDay(), prevR = ld ? ranks(standings(0, ld)) : null, hasPrev = prevR && S.matches.some((m) => m.r1 != null && m.start != null && dayKey(m.start) < ld);
  const nowR = ranks(t);
  const arrow = (u) => { if (!hasPrev) return ""; const d = prevR[u] - nowR[u]; return d > 0 ? `<span class="up">▲${d}</span>` : d < 0 ? `<span class="dn">▼${-d}</span>` : `<span class="mu">–</span>`; };
  const sel = S.rangUser && t.some((x) => x.uid === S.rangUser) ? S.rangUser : null;
  const rows = t.map((x) => `<tr class="pick ${x.uid === S.store.uid ? "q" : ""} ${x.uid === sel ? "sel" : ""}" data-act="rangu" data-u="${x.uid}"><td>${nowR[x.uid]}.</td><td class="l">${esc(x.name)} ${arrow(x.uid)}</td><td><b>${fmtPts(x.pts)}</b></td><td>${x.win}</td><td>${x.exact}</td>${r ? "" : `<td>${x.bonus ? fmtPts(x.bonus) : "–"}</td>`}</tr>`).join("");
  return `<div class="card"><h2>Rangliste</h2>
  <div class="seg"><button class="b sm ${r ? "" : "p"}" data-act="rround" data-r="0">Gesamt</button>${rounds.map((x) => `<button class="b sm ${r === x ? "p" : ""}" data-act="rround" data-r="${x}">${esc(roundOf(x).name)}</button>`).join("")}</div>
  <div class="sc"><table><thead><tr><th>#</th><th class="l">Name</th><th>Punkte</th><th>Sieger richtig</th><th>Exakt</th>${r ? "" : "<th>Zusatz</th>"}</tr></thead><tbody>${rows}</tbody></table></div>
  <p class="mu">${r ? `Nur Partien der ${esc(roundOf(r).name)}, ohne Zusatzfragen.` : `Gleichstand: mehr exakte Ergebnisse liegt vorne.${hasPrev ? ` Pfeile: Veränderung durch die Partien vom ${dayLabel(ld)}` : ""}`} Tipp auf einen Namen für seine Bilanz.</p></div>` + myStats(r, sel);
}
/* Tagessiege: nur abgeschlossene Tage (alle Partien des Tages mit Ergebnis), bei Gleichstand zählt der Sieg für alle */
function dayWins(round = 0) {
  const R = rules(), days = {};
  for (const m of S.matches) {
    if (!ready(m) || m.start == null || (round && m.round !== round)) continue;
    const k = dayKey(m.start), d = (days[k] = days[k] || { open: false, pts: {} });
    if (m.r1 == null || !m.tips) { d.open = true; continue; }
    for (const [u, t] of Object.entries(m.tips)) { const p = points(m, t, R); d.pts[u] = (d.pts[u] || 0) + (p && p.win ? p.pts : 0); }
  }
  const wins = {}, best = {};
  for (const [k, d] of Object.entries(days)) {
    if (d.open) continue;
    const top = Math.max(0, ...Object.values(d.pts));
    for (const [u, v] of Object.entries(d.pts)) {
      if (top > 0 && v === top) wins[u] = (wins[u] || 0) + 1;
      if (v > 0 && (!best[u] || v > best[u].pts)) best[u] = { pts: v, day: k };
    }
  }
  return { wins, best };
}
/* Persönliche Bilanz (nur Anzeige, rechnet aus den gespeicherten Tipps) */
function myStats(round = 0, who = null) {
  const self = S.store?.uid, u = who || self; if (!u || (!who && !isPlayer())) return "";
  const own = u === self;
  const R = rules(); let n = 0, win = 0, exact = 0, pts = 0, best = null, fav = 0, under = 0, underWin = 0;
  for (const m of S.matches) {
    if (m.r1 == null || (round && m.round !== round)) continue;
    const t = (m.tips || {})[u] || (own ? S.mine[m.id] : null); if (!t) continue;
    const p = points(m, t, R); n++;
    const pickFirst = t[0] > t[1], q = pickFirst ? m.o1 : m.o2, qo = pickFirst ? m.o2 : m.o1;
    if (q != null && qo != null) { if (q > qo) under++; else fav++; }
    if (p && p.win) { win++; pts += p.pts; if (p.exact) exact++; if (q != null && qo != null && q > qo) underWin++; if (!best || p.pts > best.pts) best = { pts: p.pts, m, t }; }
  }
  const dw = dayWins(round), wins = dw.wins[u] || 0, bd = dw.best[u];
  if (!n) return who && !own ? `<div class="card"><h2>Bilanz von ${esc(nameOf(u))}</h2><p class="mu">Noch keine gewerteten Tipps.</p></div>` : "";
  const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const cell = (big, small) => `<div class="st"><b class="tn">${big}</b><span class="mu">${small}</span></div>`;
  return `<div class="card"><h2>${own ? "Deine Bilanz" : `Bilanz von ${esc(nameOf(u))}`}${round ? ` · ${esc(roundOf(round).name)}` : ""}</h2>
  <div class="sts">${cell(`${win}/${n}`, `Sieger richtig (${pc(win, n)} %)`)}${cell(exact, `exakt (${pc(exact, n)} %)`)}${cell(fmtPts(pts / n), "Punkte pro Tipp")}${cell(`${underWin}/${under}`, "Aussenseiter-Tipps richtig")}${cell(`${wins} 🏆`, wins === 1 ? "Tagessieg" : "Tagessiege")}</div>
  ${bd ? `<p class="mu">Bester Tag: <b>+${fmtPts(Math.round(bd.pts * 10) / 10)}</b> am ${dayLabel(bd.day)}</p>` : ""}
  ${best ? `<p class="mu">Bester Tipp: <b>+${fmtPts(best.pts)}</b> mit ${best.t.join(":")} bei ${esc(best.m.p1)} – ${esc(best.m.p2)} (${best.m.r1}:${best.m.r2}).</p>` : ""}</div>`;
}

/* Tippübersicht pro Spieltag: Mitspieler × begonnene Partien eines Tages */
function viewOverview() {
  const begun = S.matches.filter((m) => ready(m) && started(m) && m.start != null);
  const days = [...new Set(begun.map((m) => dayKey(m.start)))].sort();
  if (!days.length) return `<div class="card"><h2>Tippübersicht</h2><p class="mu">Sobald die erste Partie begonnen hat, siehst du hier alle Tipps.</p></div>`;
  const d = days.includes(S.ovDay) ? S.ovDay : days[days.length - 1];
  const ms = begun.filter((m) => dayKey(m.start) === d).sort((a, b) => a.start - b.start || a.round - b.round || a.no - b.no);
  const need = ms.filter((m) => !m.tips && !S.ovTips[m.id]);
  if (need.length && !S.ovLoading) { S.ovLoading = true; Promise.all(need.map((m) => S.store.listTips(S.code, m.id, tipSig(m)).then((t) => (S.ovTips[m.id] = t)).catch(() => (S.ovTips[m.id] = {})))).then(() => { S.ovLoading = false; render(); }); }
  const R = rules(), short = (n) => (n || "").split(" ").pop().slice(0, 10);
  const total = Object.fromEntries(standings(0).map((x) => [x.uid, x.pts]));
  /* Mutiger Tipp: höchstens 20 % der Tipps (mind. 5 Tipps) haben diesen Sieger */
  const braveSide = (m) => {
    const ts = Object.values(m.tips || S.ovTips[m.id] || {}); if (ts.length < 5) return 0;
    const n1 = ts.filter((t) => t[0] > t[1]).length, n2 = ts.length - n1, lim = ts.length * 0.2;
    return n1 > 0 && n1 <= lim ? 1 : n2 > 0 && n2 <= lim ? 2 : 0;
  };
  const brave = Object.fromEntries(ms.map((m) => [m.id, braveSide(m)]));
  const cell = (m, p) => {
    const tips = m.tips || S.ovTips[m.id] || {}, t = tips[p.uid];
    if (!t) return { h: `<td class="mu">–</td>`, pts: 0 };
    const pp = m.r1 != null ? points(m, t, R) : null;
    const cls = !pp ? "" : pp.exact ? "ex" : pp.win ? "ok" : "no";
    const adm = m.byAdmin && m.byAdmin[p.uid] ? "*" : "";
    const bv = brave[m.id] && (t[0] > t[1] ? 1 : 2) === brave[m.id];
    return { h: `<td class="ov ${cls} ${bv ? "brave" : ""}"${bv ? ` title="Mutiger Tipp"` : ""}><b class="tn">${bv ? "🔥" : ""}${t.join(":")}${adm}</b>${pp && pp.pts ? `<br><small>+${fmtPts(Math.round(pp.pts * 10) / 10)}</small>` : ""}</td>`, pts: pp ? pp.pts : 0 };
  };
  const data = S.players.map((p) => { const cs = ms.map((m) => cell(m, p)); return { p, cs, day: cs.reduce((a, c) => a + c.pts, 0) }; })
    .sort((a, b) => b.day - a.day || (total[b.p.uid] || 0) - (total[a.p.uid] || 0) || a.p.name.localeCompare(b.p.name));
  const dayDone = ms.every((m) => m.r1 != null), best = Math.max(0, ...data.map((x) => x.day));
  const head = ms.map((m) => `<th title="${esc(m.p1)} – ${esc(m.p2)}">${esc(short(m.p1))}<br>${esc(short(m.p2))}<br><span class="tn">${m.r1 != null ? `${m.r1}:${m.r2}` : "läuft"}</span></th>`).join("");
  const rows = data.map(({ p, cs, day }) => `<tr class="${p.uid === S.store.uid ? "q" : ""}"><td class="l nm">${esc(p.name)}${dayDone && best > 0 && day === best ? " 🏆" : ""}</td><td class="pk"><b>${fmtPts(Math.round(day * 10) / 10)}</b></td><td class="pk2">${fmtPts(Math.round((total[p.uid] || 0) * 10) / 10)}</td>${cs.map((c) => c.h).join("")}</tr>`).join("");
  return `<div class="card"><h2>Tippübersicht</h2>
  <div class="seg">${days.map((x) => `<button class="b sm ${d === x ? "p" : ""}" data-act="ovday" data-d="${x}">${dayLabel(x)}</button>`).join("")}</div>
  <div class="sc"><table class="ovt"><thead><tr><th class="l nm">Name</th><th class="pk">Tag</th><th class="pk2">Gesamt</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>
  <p class="mu"><span class="lg ex">★ exakt</span> <span class="lg ok">Sieger richtig</span> <span class="lg no">falsch</span> · 🏆 Tagessieger · 🔥 mutiger Tipp (höchstens jeder Fünfte tippt diesen Sieger) · * vom Spielleiter nachgetragen. Tipps erscheinen erst ab Spielbeginn.</p></div>`;
}

/* Tipp-Verteilung einer Partie (ab Spielbeginn) */
function tipDist(m, tips) {
  const list = Object.values(tips || {}); if (!list.length) return "";
  const a = list.filter((t) => t[0] > t[1]).length, b = list.length - a;
  const cnt = {}; list.forEach((t) => { const k = t.join(":"); cnt[k] = (cnt[k] || 0) + 1; });
  const top = Object.entries(cnt).sort((x, y) => y[1] - x[1])[0];
  const pa = Math.round((a / list.length) * 100), short = (n) => (n || "").split(" ").pop();
  return `<div class="td"><div class="tdb"><span style="width:${pa}%"></span></div>
  <div class="tdl"><span>${a} × ${esc(short(m.p1))}</span><span class="mu">häufigster Tipp ${top[0]} (${top[1]}×)</span><span>${b} × ${esc(short(m.p2))}</span></div></div>`;
}

function bonusOdd(kind, key) { return (S.group?.bonusOdds?.[kind] || {})[key] ?? null; }
function bonusPts(kind, key) { const o = bonusOdd(kind, key); return o != null ? o : rules()[kind]; }
function bonusScore(b) {
  const br = S.group?.bonusResult || {}; let p = 0;
  if (br.champ && b.champ === br.champ) p += bonusPts("champ", b.champ);
  if (Array.isArray(br.sf) && Array.isArray(b.sf)) for (const n of new Set(b.sf)) if (n && br.sf.includes(n)) p += bonusPts("sf", n);
  if (br.nine != null && b.nine === br.nine) p += bonusPts("nine", b.nine);
  return p;
}
function allPlayers() {
  const s = new Set();
  S.matches.filter((m) => m.round === 1).forEach((m) => { if (m.p1) s.add(m.p1); if (m.p2) s.add(m.p2); });
  if (!s.size) S.matches.forEach((m) => { if (m.p1) s.add(m.p1); if (m.p2) s.add(m.p2); });
  return [...s].sort((a, b) => a.localeCompare(b));
}
function playerSelect(id, val, kind, locked) {
  const list = [...allPlayers()].sort((a, b) => (bonusOdd(kind, a) ?? 9e9) - (bonusOdd(kind, b) ?? 9e9) || a.localeCompare(b));
  return `<select id="${id}" ${locked ? "disabled" : ""}><option value="">– wählen –</option>${list.map((n) => `<option value="${esc(n)}" ${n === val ? "selected" : ""}>${esc(n)} · ${fmtPts(bonusPts(kind, n))} Pkt</option>`).join("")}</select>`;
}
/* Spieler, die eine Partie mit eingetragenem Ergebnis verloren haben */
function outPlayers() {
  const o = new Set();
  for (const m of S.matches) if (m.r1 != null && m.p1 && m.p2) o.add(m.r1 > m.r2 ? m.p2 : m.p1);
  return o;
}
function bonusAnswers() {
  const br = S.group.bonusResult || {}, all = S.bonusAll || [], name = (u) => nameOf(u);
  const group = (key) => { const m = new Map(); for (const x of all) { const vals = key === "sf" ? (x.sf || []) : x[key] != null ? [x[key]] : []; for (const v of vals) { if (!m.has(v)) m.set(v, []); m.get(v).push(name(x.uid)); } } return [...m.entries()].sort((a, b) => b[1].length - a[1].length || String(a[0]).localeCompare(String(b[0]))); };
  const nineName = (k) => (NINE.find((x) => x[0] === k) || [0, k])[1];
  const block = (title, kind, rows, isHit, label = (v) => v) => `<div class="ba"><h3 class="sub">${title}</h3>${rows.length ? rows.map(([v, ns]) => {
    const hit = isHit(v);
    const pct = Math.round((ns.length / Math.max(1, all.length)) * 100);
    return `<div class="bar ${hit === true ? "hit" : hit === false ? (kind !== "nine" && outN.has(v) ? "out" : "miss") : ""}"><div class="bh"><b>${hit === true ? "✓ " : hit === false ? "✗ " : ""}${esc(label(v))}${hit === false && kind !== "nine" && outN.has(v) ? ` <span class="ko">ausgeschieden</span>` : ""}</b><span class="pt">${fmtPts(bonusPts(kind, v))} Pkt</span></div>
      <div class="bm"><span style="width:${pct}%"></span><em>${ns.length}</em></div><div class="bn">${ns.map((n) => `<i>${esc(n)}</i>`).join("")}</div></div>`;
  }).join("") : `<p class="mu">Keine Antworten.</p>`}</div>`;
  const champDone = br.champ != null, sfDone = Array.isArray(br.sf) && br.sf.length, nineDone = br.nine != null;
  const outN = outPlayers(), outOf = (v) => (outN.has(v) ? false : null);
  let h = `<div class="card"><h2>Alle Antworten</h2><p class="mu">${all.length} Mitspieler haben geantwortet. ${champDone || sfDone || nineDone ? "✓ = richtig." : "Aufgelöst wird am Ende der WM."}${outN.size ? " Rot = schon ausgeschieden." : ""}</p>`;
  h += block("Weltmeister", "champ", group("champ"), (v) => (champDone ? v === br.champ : outOf(v)));
  h += block("Halbfinale", "sf", group("sf"), (v) => (sfDone ? br.sf.includes(v) : outOf(v)));
  h += block("9-Darter", "nine", group("nine"), (v) => (nineDone ? v === br.nine : null), nineName);
  if (champDone || sfDone || nineDone) {
    const rows = all.map((x) => ({ x, p: bonusScore(x) })).sort((a, b) => b.p - a.p);
    h += `<h3 class="sub">Punkte aus Zusatzfragen</h3><div class="sc"><table><tbody>${rows.map(({ x, p }) => `<tr><td class="l">${esc(name(x.uid))}</td><td><b>${fmtPts(Math.round(p * 10) / 10)}</b></td></tr>`).join("")}</tbody></table></div>`;
  }
  return h + `</div>`;
}
function viewBonus() {
  const b = S.bonus || {}, locked = bonusLocked(), sf = Array.isArray(b.sf) ? b.sf : [];
  let h = `<div class="card"><h2>Zusatzfragen</h2>
  <p class="mu">${locked ? "Die Zusatzfragen sind gesperrt." : S.group.bonusLock ? `Tippbar bis ${fmtWhen(S.group.bonusLock)}.` : "Tippbar bis zum Start des Turniers."} Punkte = Quote der gewählten Antwort.</p>
  <div class="bq"><label>Wer wird Weltmeister?</label>${playerSelect("tt-champ", b.champ, "champ", locked)}</div>
  <div class="bq"><label>Welche 4 Spieler erreichen das Halbfinale? <span class="mu">Punkte für jeden Treffer</span></label>
    ${[0, 1, 2, 3].map((i) => playerSelect("tt-sf" + i, sf[i], "sf", locked)).join("")}</div>
  <div class="bq"><label>Wie viele 9-Darter gibt es bei der WM?</label>
    <select id="tt-nine" ${locked ? "disabled" : ""}><option value="">– wählen –</option>${NINE.map(([k, t]) => `<option value="${k}" ${b.nine === k ? "selected" : ""}>${t} · ${fmtPts(bonusPts("nine", k))} Pkt</option>`).join("")}</select></div>
  ${locked ? "" : `<button class="b p" data-act="savebonus">Speichern</button>`}</div>`;
  if (locked && S.bonusAll) h += bonusAnswers();
  return h;
}
function viewRegeln() {
  const R = rules();
  return `<div class="card"><h2>Tippen</h2>
  <ul class="rl">
    <li>Pro Partie tippst du das Satzergebnis, zum Beispiel 3:1. Damit tippst du auch den Sieger.</li>
    <li><b>Tippschluss</b> ist der Beginn der Session, also 13:30 oder 20:00 Uhr, auch wenn die Partie selbst später startet. Danach ist der Tipp gesperrt.</li>
    <li>Bis zum Tippschluss kannst du deinen Tipp jederzeit ändern. Die Tipps der anderen und die Tipp-Verteilung siehst du erst ab Spielbeginn.</li>
    <li>Die Paarungen ab der 2. Runde erscheinen, sobald die Ergebnisse der Runde davor eingetragen sind.</li>
  </ul></div>
  <div class="card"><h2>Punkte pro Partie</h2>
  <ul class="rl">
    <li><b>Richtiger Sieger:</b> Du bekommst die Siegquote als Punkte. Richtig auf den Aussenseiter mit Quote 3,50 gibt 3,5 Punkte, auf den Favoriten mit 1,20 nur 1,2.</li>
    <li><b>Exaktes Ergebnis:</b> Statt der Siegquote bekommst du die Ergebnisquote. Sie steht klein unter jedem Ergebnis, zum Beispiel 3:1 · 4,4. Je unwahrscheinlicher das Ergebnis, desto mehr Punkte${R.exactCap ? `, höchstens ${fmtPts(R.exactCap)}` : ", ohne Obergrenze"}.</li>
    <li>Die Ergebnisquoten werden aus den beiden Siegquoten berechnet. Es zählen die Quoten, die bei Spielbeginn eingetragen sind.</li>
    <li>Falscher Sieger: 0 Punkte.</li>
  </ul></div>
  <div class="card"><h2>Zusatzfragen</h2>
  <ul class="rl">
    <li><b>Weltmeister:</b> Trifft dein Tipp, bekommst du seine Quote als Punkte.</li>
    <li><b>Halbfinale:</b> Du wählst 4 Spieler. Für jeden, der das Halbfinale erreicht, gibt es seine Quote.</li>
    <li><b>9-Darter:</b> keiner, genau einer oder zwei und mehr bei der ganzen WM. Für die richtige Antwort gibt es ihre Quote.</li>
    <li>Die Quoten stehen direkt bei der Auswahl. Tippbar bis ${S.group?.bonusLock ? fmtWhen(S.group.bonusLock) : "zum Start des Turniers"}, danach siehst du die Antworten aller.</li>
  </ul></div>
  <div class="card"><h2>Wertung</h2>
  <ul class="rl">
    <li><b>Rangliste:</b> Gesamt mit Zusatzfragen oder pro Runde. Die Pfeile zeigen, wie sich die Plätze durch den letzten Spieltag verändert haben.</li>
    <li><b>Übersicht:</b> Alle Tipps eines Spieltags. Gold heisst exakt, Grün Sieger richtig, Rot falsch. Wer an einem Tag die meisten Punkte holt, ist Tagessieger 🏆.</li>
    <li>Gleichstand: Mehr exakte Ergebnisse liegt vorne.</li>
    <li>Hat jemand einen Tipp vergessen, kann der Spielleiter ihn nachtragen. Er ist für alle mit * markiert.</li>
  </ul></div>
  <div class="card"><h2>Einladen</h2><p class="mu">Schick diesen Link an deine Freunde:</p>
  <div class="row"><input readonly id="tt-link" value="${esc(inviteLink())}" style="flex:1"><button class="b" data-act="copy">Kopieren</button></div>
  <p class="mu">Code: <b class="tn">${esc(S.code)}</b></p></div>
  <p class="mu ctr">Angemeldet als ${esc(S.store.email || S.store.userName || "?")} · Spielname ${esc(me()?.name || "–")}</p>
  <p class="mu ctr">${isAdmin() ? "" : `<button class="b sm warn" data-act="leave">Tipprunde verlassen</button> `}<button class="b sm" data-act="switch">Andere Tipprunde / neue erstellen</button> <button class="b sm" data-act="signout">Abmelden</button></p>`;
}

function inviteLink() { const u = new URL(location.href); u.search = "?g=" + S.code; u.hash = ""; return u.toString(); }

/* ---------------------------- Spielleiter ------------------------- */
function setupCard(open) {
  let h = `<details class="card"${open ? " open" : ""}><summary><b>${S.matches.length ? "Partien neu anlegen" : "Turnier anlegen"}</b></summary>
  <p class="mu">Kopier die Paarungen der 1. Runde in der Reihenfolge des Turnierbaums hinein, eine Partie pro Zeile, mit Datumszeilen, Uhrzeit und Quoten, zum Beispiel <code>20:00 Littler – Kist 1,04 15,00</code>. Bei 64 Partien baut die Seite den ganzen WM-Turnierbaum bis zum Finale.</p>
  <textarea id="tt-paste" rows="8" placeholder="Fr, 11.12.2026&#10;20:00 Luke Littler – Christian Kist 1,04 15,00"></textarea>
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
  return h + `</details>`;
}
function roundStatus(r) {
  const ms = S.matches.filter((m) => m.round === r), rd = ms.filter(ready);
  return { all: ms.length, ready: rd.length, noOdds: rd.filter((m) => !started(m) && (!m.o1 || !m.o2)).length, noTime: rd.filter((m) => m.start == null && !m.locked).length, done: ms.filter((m) => m.r1 != null).length };
}
function adminRounds() {
  if (!S.matches.length) return setupCard(true);
  const rounds = [...new Set(S.matches.map((m) => m.round))].sort((a, b) => a - b);
  const r = rounds.includes(S.adminRound) ? S.adminRound : (rounds.find((x) => S.matches.some((m) => m.round === x && m.r1 == null)) ?? rounds[0]);
  S.adminRound = r;
  let h = `<div class="seg">${rounds.map((x) => { const st = roundStatus(x), warn = st.ready && (st.noOdds || st.noTime); return `<button class="b sm ${r === x ? "p" : ""}" data-act="around" data-r="${x}">${esc(roundOf(x).name)}${warn ? " ●" : st.done === st.all ? " ✓" : ""}</button>`; }).join("")}</div>`;
  const st = roundStatus(r);
  h += `<div class="card"><h2>${esc(roundOf(r).name)}</h2>
  <p class="mu">${st.ready} von ${st.all} Paarungen stehen fest · ${st.done} beendet${st.noOdds ? ` · <span class="wa">${st.noOdds} ohne Quote</span>` : ""}${st.noTime ? ` · <span class="wa">${st.noTime} ohne Beginn</span>` : ""}</p>
  ${st.ready < st.all ? `<p class="mu">Die übrigen Paarungen entstehen automatisch, sobald du die Ergebnisse der Runde davor einträgst.</p>` : ""}
  <h3 class="sub">Quoten und Zeiten einfügen</h3>
  <p class="mu">Eine Partie pro Zeile, zum Beispiel <code>Littler – Price 1,55 2,45</code>. Mit Datumszeile darüber und Uhrzeit vorne wird auch der Beginn gesetzt. Die Seite sucht die Partien in dieser Runde über die Namen, Reihenfolge egal.</p>
  <textarea id="tt-odds" rows="5" placeholder="Sa, 02.01.2027&#10;20:00 Luke Littler – Gerwyn Price 1,55 2,45"></textarea>
  <div class="row"><button class="b" data-act="oddsparse">Vorschau</button></div>`;
  if (S.oddsPreview) {
    const o = S.oddsPreview;
    h += `<p><b>${o.hit.length} Partien zugeordnet</b>${o.miss.length ? `, <span class="wa">${o.miss.length} nicht gefunden</span>` : ""}.</p>
    <div class="sc"><table><thead><tr><th class="l">Partie</th><th>Q1</th><th>Q2</th><th>Beginn</th></tr></thead><tbody>${o.hit.map((x) => `<tr><td class="l">${x.m.p1 && x.m.p2 ? `${esc(x.m.p1)} – ${esc(x.m.p2)}` : `${esc(roundOf(x.m.round).name)}, Partie ${x.m.no}`}</td><td>${fmtOdd(x.o1)}</td><td>${fmtOdd(x.o2)}</td><td>${x.start ? fmtWhen(x.start) : "–"}</td></tr>`).join("")}</tbody></table></div>
    ${o.miss.length ? `<p class="wa">Nicht gefunden: ${o.miss.map((x) => esc(x.p1.slice(0, 60) + " – " + x.p2.slice(0, 60))).join("; ")}</p>` : ""}
    <div class="row"><button class="b p" data-act="oddsapply">Übernehmen</button><button class="b" data-act="oddsdrop">Verwerfen</button></div>`;
  }
  h += `<h3 class="sub">Partien</h3>
  <p class="mu">Quoten und Beginn kannst du auch hier einzeln ändern, gespeichert wird beim Verlassen des Feldes. Ein Klick auf ein Ergebnis trägt es ein, sperrt die Tipps und setzt den Sieger in die nächste Runde.</p>
  <div class="row"><label>Beginn für alle offenen Partien <input type="datetime-local" id="tt-allstart"></label><button class="b sm" data-act="allstart">Setzen</button></div>`;
  for (const m of S.matches.filter((x) => x.round === r).sort((a, b) => (a.start ?? 9e15) - (b.start ?? 9e15) || a.no - b.no)) h += adminRow(m);
  h += `</div>` + adminTipCard();
  return h;
}
function adminBonus() {
  const br = S.group.bonusResult || {};
  return `<div class="card"><h2>1. Tippschluss</h2>
  <p class="mu">Bis wann die Zusatzfragen getippt werden können, am besten Beginn der ersten Partie.</p>
  <div class="row"><input type="datetime-local" id="tt-block" value="${toLocalInput(S.group.bonusLock)}"><button class="b p" data-act="saveblock">Speichern</button></div>
  ${S.group.bonusLock ? `<p class="mu">Aktuell: ${fmtWhen(S.group.bonusLock)}${bonusLocked() ? " (gesperrt)" : ""}</p>` : `<p class="wa">Noch kein Tippschluss gesetzt.</p>`}</div>
  <div class="card"><h2>2. Quoten</h2>
  <p class="mu">Ein Spieler pro Zeile mit Quote, zum Beispiel <code>Luke Littler 2,3</code>. Die Namen werden den Spielern der Auslosung zugeordnet.</p>
  <div class="blk"><b>Weltmeister</b> <span class="mu">(${Object.keys(S.group.bonusOdds?.champ || {}).length} Quoten gespeichert)</span><textarea id="tt-bo-champ" rows="5">${esc(oddsText("champ"))}</textarea></div>
  <div class="blk"><b>Halbfinale</b> <span class="mu">(${Object.keys(S.group.bonusOdds?.sf || {}).length} Quoten gespeichert)</span><textarea id="tt-bo-sf" rows="5">${esc(oddsText("sf"))}</textarea></div>
  <div class="grid2">${NINE.map(([k, t]) => `<label>9-Darter: ${t} <input class="n" id="tt-bo-n${k.replace("+", "p")}" value="${bonusOdd("nine", k) ?? ""}"></label>`).join("")}</div>
  <button class="b p" data-act="savebonusodds">Quoten speichern</button></div>
  <div class="card"><h2>3. Auflösung</h2>
  <p class="mu">Erst am Ende der WM eintragen. Die Halbfinalisten kannst du schon nach dem Viertelfinale eintragen.</p>
  <div class="grid2">
    <label>Weltmeister <select id="tt-res-champ"><option value="">–</option>${allPlayers().map((n) => `<option ${br.champ === n ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
    ${[0, 1, 2, 3].map((i) => `<label>Halbfinalist ${i + 1} <select id="tt-res-sf${i}"><option value="">–</option>${allPlayers().map((n) => `<option ${(br.sf || [])[i] === n ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`).join("")}
    <label>9-Darter <select id="tt-res-nine"><option value="">–</option>${NINE.map(([k, t]) => `<option value="${k}" ${br.nine === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
  </div>
  <button class="b" data-act="savebonusres">Auflösung speichern</button></div>`;
}
function adminPlayers() {
  if (S.done === undefined && S.store.listDone) { S.done = null; S.store.listDone(S.code).then((x) => { S.done = x; render(); }).catch(() => { S.done = false; render(); }); }
  return doneCard() + botCard() + `<div class="card"><h2>Einladen</h2>
  <div class="row"><input readonly id="tt-link" value="${esc(inviteLink())}" style="flex:1"><button class="b" data-act="copy">Kopieren</button></div>
  <p class="mu">${S.players.length} Mitspieler. Mit × entfernst du jemanden aus der Runde.</p>
  <div class="ot">${S.players.map((p) => `<span class="chip">${esc(p.name)}${p.uid === S.store.uid ? " (du)" : ` <button class="x" title="Entfernen" data-act="kick" data-u="${p.uid}">×</button>`}</span>`).join("")}</div></div>`;
}
/* Modell-Tipper: virtueller Mitspieler, dessen Tipps der Spielleiter einfügt */
const BOT_ID = "bot-modell";
function botCard() {
  const bot = S.players.find((p) => p.uid === BOT_ID);
  if (!bot) return `<details class="card"><summary><b>Modell-Tipper hinzufügen</b></summary>
  <p class="mu">Ein virtueller Mitspieler, der nur nach Statistik tippt. Er erscheint ganz normal in der Rangliste. Seine Tipps fügst du hier ein.</p>
  <div class="row"><input id="tt-bot-name" maxlength="24" value="Leave26-Modell 🤖" style="flex:1"><button class="b p" data-act="botadd">Hinzufügen</button></div></details>`;
  return `<details class="card"${S.botOpen ? " open" : ""}><summary><b>Tipps für ${esc(bot.name)} einfügen</b></summary>
  <p class="mu">Eine Partie pro Zeile, zum Beispiel <code>Luke Littler – Christian Kist 3:0</code>. Zusatzfragen als <code>Weltmeister: …</code>, <code>Halbfinale: A, B, C, D</code> und <code>9-Darter: 0, 1 oder 2+</code>. Begonnene Partien werden übersprungen. Erneutes Einfügen überschreibt die Tipps.</p>
  <textarea id="tt-bot-txt" rows="8" placeholder="Luke Littler – Christian Kist 3:0"></textarea>
  <div class="row"><button class="b p" data-act="botimport">Tipps speichern</button></div>
  ${S.botRes ? `<p class="${S.botRes.miss.length ? "wa" : "mu"}">${esc(S.botRes.text)}</p>` : ""}</details>`;
}
function parseBotTips(text) {
  const rows = [], bonus = {}, bad = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    let m;
    if ((m = line.match(/^weltmeister\s*:\s*(.+)$/i))) { bonus.champ = m[1].trim(); continue; }
    if ((m = line.match(/^halbfinale\s*:\s*(.+)$/i))) { bonus.sf = m[1].split(/[,;]/).map((x) => x.trim()).filter(Boolean).slice(0, 4); continue; }
    if ((m = line.match(/^9-?darter\s*:\s*(0|1|2\+)\s*$/i))) { bonus.nine = m[1]; continue; }
    m = line.match(/^(.+?)\s+[–—-]\s+(.+?)\s+(\d{1,2})\s*:\s*(\d{1,2})\s*$/);
    if (m) rows.push({ p1: m[1].trim(), p2: m[2].trim(), s1: +m[3], s2: +m[4] }); else bad.push(line);
  }
  return { rows, bonus, bad };
}
async function importBot(text) {
  const st = S.store, code = S.code, { rows, bonus, bad } = parseBotTips(text);
  const open = S.matches.filter((m) => ready(m));
  const last = (n) => norm(n).split(" ").slice(-1)[0];
  let ok = 0; const skip = [], miss = [...bad];
  for (const r of rows) {
    let m = open.find((x) => (sameName(x.p1, r.p1) && sameName(x.p2, r.p2)) || (sameName(x.p1, r.p2) && sameName(x.p2, r.p1)));
    let swap = m ? !sameName(m.p1, r.p1) : false;
    if (!m) { const c = open.filter((x) => (last(x.p1) === last(r.p1) && last(x.p2) === last(r.p2)) || (last(x.p1) === last(r.p2) && last(x.p2) === last(r.p1))); if (c.length === 1) { m = c[0]; swap = last(m.p1) !== last(r.p1); } }
    if (!m) { miss.push(`${r.p1} – ${r.p2}`); continue; }
    if (started(m)) { const ln = (n) => n.split(" ").slice(-1)[0]; skip.push(`${ln(m.p1)} – ${ln(m.p2)}`); continue; }
    const [s1, s2] = swap ? [r.s2, r.s1] : [r.s1, r.s2];
    if (s1 === s2) { miss.push(`${r.p1} – ${r.p2} (unentschieden)`); continue; }
    if (Math.max(s1, s2) !== m.first) { miss.push(`${r.p1} – ${r.p2} ${r.s1}:${r.s2} (gespielt wird bis ${m.first})`); continue; }
    await st.setTipFor(code, m.id, BOT_ID, s1, s2); ok++;
  }
  let btxt = "";
  if (Object.keys(bonus).length) {
    if (bonusLocked()) btxt = " Zusatzfragen sind schon gesperrt, nicht gespeichert.";
    else {
      const names = allPlayers(), pick = (n) => names.find((x) => sameName(x, n)) || null;
      const b = {};
      if (bonus.champ) { b.champ = pick(bonus.champ); if (!b.champ) miss.push("Weltmeister: " + bonus.champ); }
      if (bonus.sf) { b.sf = bonus.sf.map(pick).filter(Boolean); if (b.sf.length < bonus.sf.length) miss.push("Halbfinale: " + bonus.sf.join(", ")); }
      if (bonus.nine) b.nine = bonus.nine;
      const old = (S.bonusAll || []).find((x) => x.uid === BOT_ID) || {};
      await st.setBonusFor(code, BOT_ID, { champ: b.champ ?? old.champ ?? null, sf: b.sf ?? old.sf ?? [], nine: b.nine ?? old.nine ?? null });
      btxt = " Zusatzfragen gespeichert.";
    }
  }
  S.botRes = { miss, text: `${ok} Tipps gespeichert.${skip.length ? ` Übersprungen (schon begonnen): ${skip.join(", ")}.` : ""}${btxt}${miss.length ? ` Nicht erkannt: ${miss.join("; ")}` : ""}` };
}
// Wer hat die nächsten Partien schon getippt? Nur ja/nein, keine Ergebnisse.
function doneCard() {
  const open = S.matches.filter((m) => ready(m) && !started(m) && m.start != null).sort((a, b) => a.start - b.start);
  const days = [...new Set(open.map((m) => dayKey(m.start)))].slice(0, 2);
  const ms = open.filter((m) => days.includes(dayKey(m.start)));
  const bonusOpen = !bonusLocked();
  let h = `<div class="card"><h2>Wer hat schon getippt?</h2>`;
  if (S.done === null) return h + `<p class="mu">Lädt …</p></div>`;
  if (S.done === false) return h + `<p class="wa">Konnte den Tipp-Stand nicht laden. Sind die neuen Datenbankregeln (Block <code>/d/{uid}</code>) veröffentlicht?</p></div>`;
  if (!ms.length && !bonusOpen) return h + `<p class="mu">Gerade sind keine Partien offen.</p></div>`;
  h += `<p class="mu">${ms.length ? `Die nächsten ${ms.length} Partien (${days.map(dayLabel).join(" und ")})` : "Keine offenen Partien"}${bonusOpen ? " und die Zusatzfragen" : ""}. Du siehst nur, <b>ob</b> getippt wurde, nicht was.</p>`;
  const rows = S.players.map((p) => {
    const dn = (S.done || {})[p.uid] || { m: {}, bonus: false };
    const miss = ms.filter((m) => !dn.m[m.id]);
    return { p, miss, bonus: dn.bonus, n: ms.length - miss.length };
  }).sort((a, b) => b.miss.length - a.miss.length || (a.bonus - b.bonus) || a.p.name.localeCompare(b.p.name));
  const last = (n) => String(n || "").split(" ").slice(-1)[0];
  h += `<div class="dn">${rows.map((r) => `<div class="dnr ${r.miss.length || (bonusOpen && !r.bonus) ? "" : "ok"}">
    <div class="dnh"><b>${esc(r.p.name)}</b><span>${ms.length ? `${r.n}/${ms.length}` : ""}${bonusOpen ? ` · Zusatzfragen ${r.bonus ? "✓" : "fehlen"}` : ""}</span></div>
    ${r.miss.length && r.miss.length < ms.length ? `<div class="dnm">Fehlt: ${r.miss.map((m) => `<i>${esc(last(m.p1))} – ${esc(last(m.p2))}</i>`).join("")}</div>` : r.miss.length ? `<div class="dnm">Noch nichts getippt</div>` : ""}</div>`).join("")}</div>
  <div class="row"><button class="b sm" data-act="donereload">Aktualisieren</button></div></div>`;
  return h;
}
function adminSettings() {
  return setupCard(false) + `<details class="card"><summary><b>Tipprunde zurücksetzen</b></summary>
  <p class="mu">Löscht alle Tipps, Zusatzfragen-Antworten und eingetragenen Ergebnisse, zum Beispiel nach einem Test. Partien, Quoten, Startzeiten, Zusatzfragen-Quoten und Mitspieler bleiben erhalten. Das lässt sich nicht rückgängig machen.</p>
  <button class="b warn" data-act="reset">Alle Tipps und Ergebnisse löschen</button></details>`;
}
function viewAdmin() {
  const tabs = [["runden", "Runden"], ["zusatz", "Zusatzfragen"], ["spieler", "Mitspieler"], ["setup", "Einstellungen"]];
  const v = S.adminView || "runden";
  return `<p class="mu" style="text-align:right;margin:0 0 6px">Seitenstand ${PAGE_VERSION}</p><div class="seg adm">${tabs.map(([k, t]) => `<button class="b sm ${v === k ? "p" : ""}" data-act="aview" data-v="${k}">${t}</button>`).join("")}</div>` +
    ({ runden: adminRounds, zusatz: adminBonus, spieler: adminPlayers, setup: adminSettings }[v])();
}

/* Ergebnis-Knöpfe zur gewählten Partie: Die Satzzahl hängt von der Runde ab (3:x, 4:x, 5:x …). */
function adminTipScores(m) {
  const { a, b } = scoresFor(m.first);
  return [...a, ...b].map(([x, y]) => `<button class="sb" data-act="admintip" data-s="${x}:${y}">${x}:${y}</button>`).join("");
}
/* Gespeicherte Tipps, die es bei der Partie nicht geben kann (3:1, obwohl bis 4 gespielt wird) */
function wrongTips() {
  const out = [];
  for (const m of S.matches) for (const [u, t] of Object.entries(m.tips || S.ovTips[m.id] || {}))
    if (m.first && Math.max(t[0], t[1]) !== m.first && S.players.some((p) => p.uid === u)) out.push({ m, u, t });
  return out;
}
function adminTipCard() {
  const ms = S.matches.filter((m) => ready(m)).sort((a, b) => a.round - b.round || (a.start ?? 0) - (b.start ?? 0) || a.no - b.no);
  // Vorausgewählt ist die zuletzt begonnene Partie.
  const m = ms.find((x) => x.id === S.atMatch) || ms.filter((x) => started(x)).pop() || ms[0]; if (!m) return "";
  const wrong = wrongTips();
  return `<details class="card" id="tt-at"${S.atOpen ? " open" : ""}><summary><b>Tipp für einen Mitspieler nachtragen</b></summary>
  <p class="mu">Für Mitspieler, die einen Tipp vergessen haben, auch nach Spielbeginn. Nachgetragene Tipps sind für alle mit * markiert.</p>
  <div class="grid2"><label>Mitspieler <select id="tt-at-u" data-chg="atuser">${S.players.map((p) => `<option value="${p.uid}" ${S.atUser === p.uid ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
  <label>Partie <select id="tt-at-m" data-chg="atmatch">${ms.map((x) => `<option value="${x.id}" ${x.id === m.id ? "selected" : ""}>${esc(roundOf(x.round).name)}: ${esc(x.p1)} – ${esc(x.p2)}</option>`).join("")}</select></label></div>
  <div class="sbs res" id="tt-at-s">${adminTipScores(m)}</div></details>` +
  (wrong.length ? `<div class="card"><p class="wa">Diese Tipps passen nicht zur Satzzahl der Partie. Tipp einen an und wähl das richtige Ergebnis:</p>
  <div class="row">${wrong.map((x) => `<button class="b sm" data-act="atfix" data-m="${x.m.id}" data-u="${esc(x.u)}">${esc(nameOf(x.u))}: ${esc(x.m.p1)} – ${esc(x.m.p2)} <b class="tn">${x.t.join(":")}</b></button>`).join("")}</div></div>` : "");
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
      ${started(m) ? `<button class="b sm" data-act="restart" data-m="${m.id}">Auf Start zurücksetzen</button>` : ""}
    </div>
    ${started(m) && !m.locked && m.start != null && m.start <= S.store.now() ? `<p class="mu">Der Beginn liegt in der Vergangenheit, deshalb ist die Partie gesperrt. Verschieb den Beginn, um die Tipps wieder zu öffnen.</p>` : ""}
    <div class="sbs res">${res}</div></div>`;
}

/* ---------------------------- Aktionen ---------------------------- */
async function act(e) {
  const t = e.target.closest("[data-act]"); if (!t) return;
  const a = t.dataset.act, st = S.store, code = S.code;
  try {
    if (a === "signin") {
      // Kein await davor: Das Pop-up muss direkt im Klick aufgehen.
      try { await st.signIn(); location.reload(); }
      catch (err) { const m = st.signInError ? st.signInError(err) : err.message; if (m) toast(m); }
      return;
    }
    else if (a === "signout") { await st.signOut(); localStorage.removeItem("l26-tipp-code"); location.href = location.pathname; return; }
    else if (a === "view") { S.view = t.dataset.v; render(); }
    else if (a === "rangu") { S.rangUser = S.rangUser === t.dataset.u ? null : t.dataset.u; render(); }
    else if (a === "filter") { S.filter = t.dataset.f; S.onlyMissing = false; render(); }
    else if (a === "onlymiss") { S.filter = "open"; S.onlyMissing = t.dataset.v === "1"; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (a === "open") { await openGroup(t.dataset.c); }
    else if (a === "go") { const c = $("#tt-code").value.trim().toUpperCase(); if (c) await openGroup(c); }
    else if (a === "create") {
      const name = $("#tt-gname").value.trim() || "Tipprunde", my = $("#tt-myname").value.trim();
      if (!my) return toast("Gib deinen Namen ein.");
      const want = ($("#tt-mycode")?.value || "").trim().toUpperCase();
      if (want && !/^[A-Z0-9]{6}$/.test(want)) return toast("Der Code braucht genau 6 Zeichen, nur Buchstaben und Zahlen.");
      if (want && (await st.getGroup(want).catch(() => null))) return toast("Diesen Code gibt es schon. Wähl einen anderen.");
      const c = want || newCode();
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
      const [s1, s2] = t.dataset.s.split(":").map(Number), old = S.mine[m.id];
      if (old && old[0] === s1 && old[1] === s2) {
        // Nochmal auf denselben Tipp: Tipp zurücknehmen.
        delete S.mine[m.id]; render();
        try { await st.deleteTip(code, m.id); toast("Tipp entfernt."); }
        catch (err) { S.mine[m.id] = old; render(); throw err; }
        return;
      }
      S.mine[m.id] = [s1, s2]; render();
      await st.setTip(code, m.id, s1, s2);
    }
    else if (a === "others") {
      const id = t.dataset.m;
      if (S.openTips[id]) { delete S.openTips[id]; render(); return; }
      const m = S.matches.find((x) => x.id === id);
      if (m.tips) { S.openTips[id] = m.tips; render(); return; }
      S.openTips[id] = true; render();
      S.openTips[id] = await st.listTips(code, id, tipSig(m)); render();
    }
    else if (a === "savebonus") {
      const sf = [0, 1, 2, 3].map((i) => $("#tt-sf" + i).value).filter(Boolean);
      if (new Set(sf).size !== sf.length) return toast("Jeden Halbfinalisten nur einmal wählen.");
      S.bonus = { champ: $("#tt-champ").value || null, sf, nine: $("#tt-nine").value || null };
      await st.setBonus(code, S.bonus); toast("Gespeichert.");
    }
    else if (a === "copy") { const i = $("#tt-link"); i.select(); await navigator.clipboard.writeText(i.value).catch(() => document.execCommand("copy")); toast("Link kopiert."); }
    else if (a === "parse") { S.preview = parsePairings($("#tt-paste").value); if (!S.preview.length) { S.preview = null; toast("Keine Partien erkannt. Eine Partie pro Zeile, Spieler mit „-“ getrennt."); } else render(); }
    else if (a === "oddsparse") {
      const rows = parsePairings($("#tt-odds").value);
      if (!rows.length) return toast("Keine Partien erkannt. Eine Partie pro Zeile, Spieler mit „-“ getrennt.");
      const inRound = S.matches.filter((m) => m.round === S.adminRound);
      S.oddsPreview = matchOdds(rows, inRound);
      if (S.oddsPreview.miss.length) { const rest = matchOdds(S.oddsPreview.miss, S.matches); S.oddsPreview.hit.push(...rest.hit); S.oddsPreview.miss = rest.miss; }
      render();
    }
    else if (a === "oddsdrop") { S.oddsPreview = null; render(); }
    else if (a === "oddsapply") {
      const p = {};
      for (const x of S.oddsPreview.hit) {
        if (x.m.r1 != null) continue; // nur beendete Partien bleiben unverändert; Beginn laufender Partien darf der Spielleiter korrigieren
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
        const fresh = buildBracket(S.preview), old = S.matches.map((m) => m.id);
        if (old.length) await st.deleteMatches(code, old);
        await st.putMatches(code, fresh);
        if (old.length) await st.bumpVersion(code);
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
      const R = { exact: g("#tt-r-exact", 0), exactCap: g("#tt-r-exactcap", null), fallback: g("#tt-r-fallback", 1), champ: g("#tt-r-champ", 0), sf: g("#tt-r-sf", 0), nine: g("#tt-r-nine", 0) };
      await st.updateGroup(code, { rules: R }); toast("Gespeichert.");
    }
    else if (a === "saveblock") { await st.updateGroup(code, { bonusLock: fromLocalInput($("#tt-block").value) }); toast("Tippschluss gespeichert."); }
    else if (a === "aview") { S.adminView = t.dataset.v; S.oddsPreview = null; if (t.dataset.v === "spieler") S.done = undefined; render(); }
    else if (a === "donereload") { S.done = undefined; render(); }
    else if (a === "savebonusodds") {
      const names = allPlayers();
      const c = parseBonusOdds($("#tt-bo-champ").value, names), f = parseBonusOdds($("#tt-bo-sf").value, names);
      const nine = {}; for (const [k] of NINE) { const v = num($("#tt-bo-n" + k.replace("+", "p")).value); if (v) nine[k] = v; }
      await st.updateGroup(code, { bonusOdds: { champ: c.out, sf: f.out, nine } });
      const miss = [...c.miss, ...f.miss];
      toast(`${Object.keys(c.out).length + Object.keys(f.out).length} Quoten gespeichert.${miss.length ? " Nicht gefunden: " + miss.join(", ") : ""}`);
    }
    else if (a === "savebonusres") {
      await st.updateGroup(code, { bonusResult: { champ: $("#tt-res-champ").value || null, sf: [0, 1, 2, 3].map((i) => $("#tt-res-sf" + i).value).filter(Boolean), nine: $("#tt-res-nine").value || null } });
      toast("Auflösung gespeichert.");
    }
    else if (a === "rround") { S.rangRound = +t.dataset.r; render(); }
    else if (a === "ovround") { S.ovRound = +t.dataset.r; render(); }
    else if (a === "ovday") { S.ovDay = t.dataset.d; render(); }
    else if (a === "reset") {
      if (!confirmInline(t, "Wirklich alles löschen? Nochmal klicken")) return;
      t.disabled = true; toast("Wird zurückgesetzt …");
      await st.resetTips(code, S.matches.map((m) => m.id), S.players.map((p) => p.uid));
      const p = {}; for (const m of S.matches) { p[m.id] = { r1: null, r2: null, tips: null, byAdmin: null, locked: false }; if (m.round > 1) { p[m.id].p1 = ""; p[m.id].p2 = ""; } }
      const ids = Object.keys(p); for (let i = 0; i < ids.length; i += 400) await st.updateMatches(code, Object.fromEntries(ids.slice(i, i + 400).map((k) => [k, p[k]])));
      await st.updateGroup(code, { bonusResult: null });
      await st.bumpVersion(code);
      S.mine = {}; S.bonus = null; S.bonusAll = null; S.ovTips = {}; S.openTips = {};
      toast("Tipprunde zurückgesetzt: alle Tipps und Ergebnisse gelöscht.");
    }
    else if (a === "switch") { localStorage.removeItem("l26-tipp-code"); location.href = location.pathname + "?start"; return; }
    else if (a === "leave") {
      if (!confirmInline(t, "Wirklich verlassen?")) return;
      await st.removePlayer(code, st.uid); await st.forgetGroup?.(code); localStorage.removeItem("l26-tipp-code"); location.href = location.pathname + "?start"; return;
    }
    else if (a === "admintip") {
      const u = $("#tt-at-u").value, mid = $("#tt-at-m").value, m = S.matches.find((x) => x.id === mid);
      const [s1, s2] = t.dataset.s.split(":").map(Number);
      S.atUser = u; S.atMatch = mid; S.atOpen = true;
      if (Math.max(s1, s2) !== m.first) return render();
      await st.setTipFor(code, mid, u, s1, s2);
      const patch = { byAdmin: { ...(m.byAdmin || {}), [u]: Date.now() } };
      if (m.tips) patch.tips = { ...m.tips, [u]: [s1, s2] };
      await st.updateMatches(code, { [mid]: patch });
      delete S.ovTips[mid]; delete S.openTips[mid];
      toast(`Tipp ${s1}:${s2} für ${nameOf(u)} eingetragen.`);
    }
    else if (a === "atfix") { S.atUser = t.dataset.u; S.atMatch = t.dataset.m; S.atOpen = true; render(); $("#tt-at").scrollIntoView({ block: "center" }); }
    else if (a === "around") { S.adminRound = +t.dataset.r; S.oddsPreview = null; render(); }
    else if (a === "allstart") {
      const v = fromLocalInput($("#tt-allstart").value); if (!v) return toast("Wähl Datum und Uhrzeit.");
      const p = {}; S.matches.filter((m) => m.round === S.adminRound && !started(m)).forEach((m) => (p[m.id] = { start: v }));
      await st.updateMatches(code, p); toast("Beginn gesetzt.");
    }
    else if (a === "botadd") {
      const name = ($("#tt-bot-name").value || "").trim().slice(0, 24) || "Leave26-Modell";
      await st.addBot(code, BOT_ID, name); S.botOpen = true; toast("Modell-Tipper hinzugefügt.");
    }
    else if (a === "botimport") {
      S.botOpen = true; t.disabled = true;
      try { await importBot($("#tt-bot-txt").value); } finally { t.disabled = false; }
      S.done = undefined; render();
    }
    else if (a === "kick") {
      if (!confirmInline(t, "Wirklich?")) return;
      await st.removePlayer(code, t.dataset.u); toast("Mitspieler entfernt.");
    }
    else if (a === "lock") { await st.updateMatches(code, { [t.dataset.m]: { locked: true } }); }
    else if (a === "result") { await setResult(t.dataset.m, t.dataset.s.split(":").map(Number)); }
    else if (a === "undo") { await undoResult(t.dataset.m); }
    else if (a === "restart") {
      if (!confirmInline(t, "Ergebnis und Sperre löschen? Nochmal klicken")) return;
      await restartMatch(t.dataset.m);
    }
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

async function restartMatch(id) {
  const m = S.matches.find((x) => x.id === id);
  const patch = { [id]: { r1: null, r2: null, locked: false, tips: null } };
  if (m.next && m.r1 != null) {
    const n = S.matches.find((x) => x.id === m.next);
    if (n && n.r1 == null && !started(n)) patch[n.id] = { ["p" + m.slot]: "" };
  }
  await S.store.updateMatches(S.code, patch);
  delete S.ovTips[id];
  const past = m.start != null && m.start <= S.store.now();
  toast(past ? "Zurückgesetzt. Der Beginn liegt in der Vergangenheit: verschieb ihn, damit wieder getippt werden kann." : "Partie auf Start zurückgesetzt, Tipps sind wieder offen.");
}

async function change(e) {
  const t = e.target;
  if (t.dataset.chg === "switchto") {
    if (t.value === "__new") { localStorage.removeItem("l26-tipp-code"); location.href = location.pathname + "?start"; return; }
    if (t.value) { S.view = "tipp"; await openGroup(t.value); }
    return;
  }
  // Nachtragen: Auswahl merken und die Ergebnisse der gewählten Partie zeigen.
  if (t.dataset.chg === "atuser") { S.atUser = t.value; return; }
  if (t.dataset.chg === "atmatch") {
    S.atMatch = t.value;
    const m = S.matches.find((x) => x.id === t.value); if (m) $("#tt-at-s").innerHTML = adminTipScores(m);
    return;
  }
  if (!t.dataset.f || !t.dataset.m) return;
  const f = t.dataset.f, v = f === "start" ? fromLocalInput(t.value) : num(t.value);
  try { await S.store.updateMatches(S.code, { [t.dataset.m]: { [f]: v } }); }
  catch (err) { toast("Speichern fehlgeschlagen: " + err.message); }
}

document.addEventListener("click", act);
document.addEventListener("change", change);
// Offene Karte bleibt offen, auch wenn währenddessen neu gezeichnet wird.
document.addEventListener("toggle", (e) => { if (e.target.id === "tt-at") S.atOpen = e.target.open; }, true);
boot();
