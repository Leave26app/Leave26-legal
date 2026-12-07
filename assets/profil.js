// Profilseite: Leave26-Profil aus der App, eigene Tipprunden, Konto.
import { firebase, wasSignedIn, signIn, signOut, myProfile, myGroups, avatarUrl } from "./l26-auth.js";

const el = document.getElementById("pf");
const base = document.documentElement.dataset.base || "";
const en = () => document.documentElement.lang === "en";
const t = (de, e) => (en() ? e : de);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const RANKS = [["Rookie", "Rookie"], ["Kneipen-Ass", "Pub player"], ["Vereinsspieler", "Club player"], ["Ligaspieler", "League player"], ["Bezirksspieler", "County player"], ["Profi", "Pro"], ["Bereit für den 9-Darter", "Ready for the nine-darter"]];
const BOGEY = [159, 162, 163, 165, 166, 168, 169];
const TOTAL = 169 - BOGEY.length;
const ICON = {
  fire: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 1s.7 2.6.7 4.7c0 2-1.3 3.7-3.4 3.7S7.3 7.7 7.3 5.7l.03-.4C5.3 7.8 4 11 4 14.5 4 19 7.6 22.5 12 22.5s8-3.5 8-8C20 9.1 17.4 4.3 13.5 1zM11.7 19.5c-1.8 0-3.2-1.4-3.2-3.1 0-1.6 1-2.8 2.8-3.1 1.8-.4 3.6-1.2 4.6-2.6.4 1.3.6 2.6.6 4 0 2.7-2.1 4.8-4.8 4.8z"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 6l2.3 2.3-4.9 4.9-4-4L2 16.6 3.4 18l6-6 4 4 6.3-6.3L22 12V6z"/></svg>',
  cup: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.5 1.9 4.6 4.4 4.9.6 1.5 2 2.7 3.6 3V19H7v2h10v-2h-4v-3.1c1.6-.3 3-1.5 3.6-3C19.1 12.6 21 10.5 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.8C5.8 10.4 5 9.3 5 8zm14 0c0 1.3-.8 2.4-2 2.8V7h2v1z"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z"/></svg>',
};

function isoWeekKey(d = new Date()) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - day);
  const y = x.getUTCFullYear(), w = Math.ceil(((x - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
}

function loginCard(err) {
  return `<div class="card hero"><img class="av" src="${avatarUrl(0)}" alt="">
  <h2>${t("Bei Leave26 anmelden", "Sign in to Leave26")}</h2>
  <p class="mu">${t("Mit demselben Google-Konto wie in der Leave26-App. Dann siehst du hier dein Profil und kommst auf jedem Gerät direkt in deine Tipprunden.", "Use the same Google account as in the Leave26 app. You'll see your profile here and get straight into your prediction rounds on any device.")}</p>
  <button class="b p" data-act="in">${t("Mit Google anmelden", "Sign in with Google")}</button>
  ${err ? `<p class="mu" style="color:#ff8f8f">${esc(err)}</p>` : ""}
  <p class="mu" style="font-size:13px;margin-top:16px">${t("Mehr dazu im", "More in the")} <a href="${base}/privacy-policy/">${t("Datenschutz", "privacy policy")}</a>.</p></div>`;
}

function profileCard(p, user) {
  if (!p) {
    const first = (user.displayName || "").split(" ")[0] || t("Hallo", "Hi");
    return `<div class="card hero"><img class="av" src="${avatarUrl(0)}" alt=""><p class="nm">${esc(first)}</p>
    <div class="note"><p style="margin:0">${t("Noch kein öffentliches Profil. Leg in der Leave26-App unter Freunde einen Spielernamen fest, dann erscheinen hier Level, 180er und Finishes.", "No public profile yet. Set a player name under Friends in the Leave26 app, and your level, 180s and finishes will show up here.")}</p>
    <p style="margin:10px 0 0"><a class="b" href="https://play.google.com/store/apps/details?id=com.leave26.app" rel="noopener">${t("Leave26 bei Google Play", "Leave26 on Google Play")}</a></p></div></div>`;
  }
  const rk = RANKS[p.rank] || RANKS[0];
  const wk = p.weekKey === isoWeekKey() ? `<p class="wk">${t("Diese Woche", "This week")} (KW ${+p.weekKey.slice(-2)}): <b>${p.weekPoints || 0} P</b> · ${p.weekCheckouts || 0} Checkouts · ${p.weekHighFinishes || 0} HF · ${p.week180 || 0}× 180</p>` : "";
  const tile = (ic, v, l) => `<div class="tile">${ICON[ic]}<b>${v}</b><span>${l}</span></div>`;
  return `<div class="card hero"><img class="av" src="${avatarUrl(p.avatar ?? 0)}" alt="">
  <p class="nm">${esc(p.username || p.name || "")}</p>
  <p class="rk">${esc(en() ? rk[1] : rk[0])} · Level ${p.level || 1}</p>
  <div class="tiles">
    ${tile("fire", p.total180 || 0, t("180er", "180s"))}
    ${tile("up", p.highFinishes || 0, "High Finishes")}
    ${tile("cup", p.highestFinish ? p.highestFinish : "–", t("Höchstes Finish", "Highest finish"))}
    ${tile("grid", `${p.checkoutsDone || 0} / ${TOTAL}`, "Checkouts")}
  </div>${wk}
  <p class="mu" style="font-size:13px;margin:14px 0 0">${t("So sehen dich deine Freunde in der App. Aktualisiert, wenn du die App öffnest.", "This is how friends see you in the app. Updated when you open the app.")}</p></div>`;
}

function groupsCard(g) {
  const tms = (x) => (x && x.toMillis ? x.toMillis() : +x || 0);
  const list = Object.entries(g).sort((a, b) => tms(b[1].t) - tms(a[1].t));
  return `<div class="card"><h2>${t("Meine Tipprunden", "My prediction rounds")}</h2>
  ${list.length ? `<div class="grp">${list.map(([k, x]) => `<a href="${base}/tippspiel/?g=${encodeURIComponent(k)}"><span><b>${esc(x.name || k)}</b></span><small>${esc(k)}${x.admin ? t(" · Spielleiter", " · organiser") : ""}</small></a>`).join("")}</div>`
    : `<p class="mu">${t("Noch keine. Öffne den Einladungslink, den du bekommen hast, oder erstelle selbst eine Runde.", "None yet. Open the invite link you got, or create a round yourself.")}</p>`}
  <p style="margin:14px 0 0"><a class="b" href="${base}/tippspiel/?start">${t("Zum Tippspiel", "Open prediction game")}</a></p></div>`;
}

function accountCard(user) {
  return `<div class="card acc"><span class="mu">${t("Angemeldet als", "Signed in as")} <b style="color:var(--ink)">${esc(user.email || user.displayName || "")}</b></span><button class="b" data-act="out">${t("Abmelden", "Sign out")}</button></div>`;
}

let state = null;
async function load() {
  try {
    const { user } = await firebase();
    if (!user) { state = { user: null }; return draw(); }
    const [p, g] = await Promise.all([myProfile().catch(() => null), myGroups().catch(() => ({}))]);
    state = { user, p, g };
    try { localStorage.setItem("l26-me", JSON.stringify({ name: (p && (p.username || p.name)) || (user.displayName || "").split(" ")[0], avatar: p ? p.avatar : 0 })); } catch (e) {}
    draw();
  } catch (e) { state = { user: null, err: e.message }; draw(); }
}
function draw() {
  if (!state) return;
  el.innerHTML = state.user ? profileCard(state.p, state.user) + groupsCard(state.g) + accountCard(state.user) : loginCard(state.err);
}

el.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  try {
    if (b.dataset.act === "in") { b.disabled = true; await signIn(); location.reload(); }
    if (b.dataset.act === "out") { await signOut(); location.reload(); }
  } catch (err) { b.disabled = false; state = { user: null, err: t("Anmeldung fehlgeschlagen: ", "Sign-in failed: ") + (err.code || err.message) }; draw(); }
});
document.addEventListener("l26:lang", draw);
load();
