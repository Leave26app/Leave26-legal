// Leave26 Tippspiel – Datenzugriff.
// Firestore, wenn window.L26_FIREBASE gesetzt ist; sonst ein lokaler Speicher
// (localStorage) zum Ausprobieren auf einem Gerät.

const SDK = "https://www.gstatic.com/firebasejs/10.14.1/";

export async function openStore() {
  const cfg = window.L26_FIREBASE;
  const q = new URLSearchParams(location.search);
  if (q.has("demo")) return await demoStore();
  if (cfg && cfg.apiKey && !q.has("local")) {
    return await fireStore(cfg);
  }
  return localStore();
}

/* ------------------------------------------------------------------ */
/* Firestore                                                           */
/* ------------------------------------------------------------------ */
async function fireStore(cfg) {
  const L = await import("./l26-auth.js");
  const { auth, a, fs, db, user } = await L.firebase();
  const uid = user ? user.uid : null;
  const d = (...p) => fs.doc(db, ...p);
  const c = (...p) => fs.collection(db, ...p);
  const ts = (ms) => (ms == null ? null : fs.Timestamp.fromMillis(ms));
  const ms = (t) => (t && t.toMillis ? t.toMillis() : t ?? null);
  const fromMatch = (snap) => {
    const x = snap.data();
    return { ...x, id: snap.id, start: ms(x.start) };
  };
  const fromGroup = (x) => (x ? { ...x, bonusLock: ms(x.bonusLock) } : null);

  // Sparsam lesen: Partien, Mitspieler und eingefrorene Tipps werden im Browser
  // zwischengespeichert. Danach lädt die Seite nur noch, was sich geändert hat.
  // mv (in der Tipprunde) wird beim Löschen/Zurücksetzen erhöht und macht den Speicher ungültig.
  const ver = {};
  const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll: egal */ } };
  const fromMatchC = (snap) => { const x = snap.data(); return { ...x, id: snap.id, start: ms(x.start), u: ms(x.u) }; };
  function cachedWatch(key, code, coll, field, conv, cb, maxAge) {
    const K = `l26-c:${key}:${code}`;
    let cache = lsGet(K);
    const v = ver[code] || 0;
    if (!cache || cache.v !== v || (maxAge && Date.now() - cache.saved > maxAge)) cache = null;
    const items = cache ? cache.items : {};
    let at = cache ? cache.at : 0, first = true;
    const save = () => lsSet(K, { v, at, saved: cache ? cache.saved : Date.now(), items });
    // Mit Speicher: nur Dokumente, deren Änderungszeit neuer ist (auch ab 0 – alte Dokumente ohne Zeit kommen dann nicht nochmal).
    const q = cache ? fs.query(c("tg", code, coll), fs.where(field, ">", fs.Timestamp.fromMillis(at))) : c("tg", code, coll);
    if (cache) cb(Object.values(items));
    return fs.onSnapshot(q, (snap) => {
      for (const ch of snap.docChanges()) {
        if (ch.type === "removed") { delete items[ch.doc.id]; continue; }
        const x = conv(ch.doc); items[ch.doc.id] = x;
        if (!ch.doc.metadata.hasPendingWrites && x[field] && x[field] > at) at = x[field];
      }
      if (!cache && first) cache = { saved: Date.now() };
      first = false;
      save(); cb(Object.values(items));
    });
  }
  // Tipp-Stand für den Spielleiter (tg/{code}/d/{uid}): nur „getippt ja/nein“, keine Ergebnisse.
  const mark = (code, u, data) => fs.setDoc(d("tg", code, "d", u), { ...data, t: fs.serverTimestamp() }, { merge: true }).catch((e) => console.warn("Tipp-Stand nicht gespeichert", e));
  const bump = (code) => fs.updateDoc(d("tg", code), { mv: fs.increment(1) });

  return {
    kind: "firestore",
    uid,
    userName: user ? user.displayName || "" : "",
    email: user ? user.email || "" : "",
    signIn() { return L.signIn(); },
    signInError: L.signInError,
    async signOut() { await L.signOut(); },
    async myGroups() { return await L.myGroups(); },
    async rememberGroup(code, info) {
      await fs.setDoc(d("tu", uid), { groups: { [code]: { ...info, t: fs.serverTimestamp() } }, last: code }, { merge: true });
    },
    async forgetGroup(code) {
      await fs.updateDoc(d("tu", uid), { [`groups.${code}`]: fs.deleteField() }).catch(() => {});
    },
    now: () => Date.now(),
    async getGroup(code) {
      const s = await fs.getDoc(d("tg", code));
      if (s.exists()) ver[code] = s.data().mv || 0;
      return s.exists() ? fromGroup(s.data()) : null;
    },
    watchGroup(code, cb) {
      return fs.onSnapshot(d("tg", code), (s) => cb(s.exists() ? fromGroup(s.data()) : null));
    },
    async createGroup(code, data) {
      await fs.setDoc(d("tg", code), { ...data, admin: uid, bonusLock: ts(data.bonusLock), t: fs.serverTimestamp() });
    },
    async updateGroup(code, patch) {
      const p = { ...patch };
      if ("bonusLock" in p) p.bonusLock = ts(p.bonusLock);
      await fs.updateDoc(d("tg", code), p);
    },
    watchMatches(code, cb) { return cachedWatch("m", code, "m", "u", fromMatchC, cb); },
    async putMatches(code, list) {
      for (let i = 0; i < list.length; i += 400) {
        const b = fs.writeBatch(db);
        for (const m of list.slice(i, i + 400)) {
          const { id, ...rest } = m;
          b.set(d("tg", code, "m", id), { ...rest, start: ts(rest.start ?? null), u: fs.serverTimestamp() });
        }
        await b.commit();
      }
    },
    async updateMatches(code, patches) {
      const b = fs.writeBatch(db);
      for (const [id, patch] of Object.entries(patches)) {
        const p = { ...patch };
        if ("start" in p) p.start = ts(p.start);
        p.u = fs.serverTimestamp();
        b.update(d("tg", code, "m", id), p);
      }
      await b.commit();
    },
    async bumpVersion(code) { await bump(code); },
    async resetTips(code, mids, uids) {
      const refs = [];
      for (const u of uids) { refs.push(d("tg", code, "my", u), d("tg", code, "b", u), d("tg", code, "d", u)); for (const m of mids) refs.push(d("tg", code, "m", m, "t", u)); }
      for (let i = 0; i < refs.length; i += 400) { const b = fs.writeBatch(db); refs.slice(i, i + 400).forEach((r) => b.delete(r)); await b.commit(); }
    },
    async deleteMatches(code, ids) {
      const b = fs.writeBatch(db);
      for (const id of ids) b.delete(d("tg", code, "m", id));
      await b.commit();
    },
    // Mitspieler: nur Neue/Umbenannte nachladen; alle 6 Stunden komplett (für Entfernte).
    watchPlayers(code, cb) {
      return cachedWatch("p", code, "p", "t", (s) => { const x = s.data(); return { uid: s.id, name: x.name, bot: !!x.bot, t: ms(x.t) }; }, cb, 6 * 3600e3);
    },
    async join(code, name) {
      await fs.setDoc(d("tg", code, "p", uid), { name, t: fs.serverTimestamp() });
    },
    // Modell-Tipper: ein virtueller Mitspieler (uid „bot-…“), den nur der Spielleiter anlegt und befüllt.
    async addBot(code, u, name) {
      await fs.setDoc(d("tg", code, "p", u), { name, bot: true, t: fs.serverTimestamp() });
    },
    async setBonusFor(code, u, data) {
      await fs.setDoc(d("tg", code, "b", u), { ...data, uid: u, t: fs.serverTimestamp() });
      await mark(code, u, { bonus: true });
    },
    async removePlayer(code, u) {
      await fs.deleteDoc(d("tg", code, "p", u));
      const K = `l26-c:p:${code}`, x = lsGet(K); if (x && x.items) { delete x.items[u]; lsSet(K, x); }
    },
    async getMine(code) {
      const s = await fs.getDoc(d("tg", code, "my", uid));
      return s.exists() ? s.data().tips || {} : {};
    },
    async setTip(code, mid, s1, s2) {
      await fs.setDoc(d("tg", code, "m", mid, "t", uid), { uid, s1, s2, t: fs.serverTimestamp() });
      await fs.setDoc(d("tg", code, "my", uid), { tips: { [mid]: [s1, s2] } }, { merge: true });
      await mark(code, uid, { m: { [mid]: true } });
    },
    // Tipp-Stand nachziehen (z. B. Tipps von vor der Einführung oder von einer alten Seitenversion)
    async syncDone(code, mids, bonus) {
      const m = {}; mids.forEach((x) => { m[x] = true; });
      await fs.setDoc(d("tg", code, "d", uid), { m, bonus: !!bonus, t: fs.serverTimestamp() }, { merge: true });
    },
    async setTipFor(code, mid, u, s1, s2) {
      await fs.setDoc(d("tg", code, "m", mid, "t", u), { uid: u, s1, s2, by: "admin", t: fs.serverTimestamp() });
      await mark(code, u, { m: { [mid]: true } });
    },
    // Nur für den Spielleiter: wer hat welche Partien schon getippt (ohne Ergebnis).
    async listDone(code) {
      const q = await fs.getDocs(c("tg", code, "d"));
      const out = {}; q.forEach((x) => { const y = x.data(); out[x.id] = { m: y.m || {}, bonus: !!y.bonus }; });
      return out;
    },
    // sig != null: Partie hat begonnen, Tipps ändern sich nur noch durch Nachträge des Spielleiters (in sig).
    async listTips(code, mid, sig = null) {
      const K = `l26-c:t:${code}:${mid}`;
      if (sig != null) { const x = lsGet(K); if (x && x.sig === sig && x.v === (ver[code] || 0)) return x.tips; }
      const q = await fs.getDocs(c("tg", code, "m", mid, "t"));
      const out = {};
      q.forEach((s) => { const x = s.data(); out[s.id] = [x.s1, x.s2]; });
      if (sig != null) lsSet(K, { sig, v: ver[code] || 0, tips: out });
      return out;
    },
    async getBonus(code) {
      const s = await fs.getDoc(d("tg", code, "b", uid));
      return s.exists() ? s.data() : null;
    },
    async setBonus(code, data) {
      await fs.setDoc(d("tg", code, "b", uid), { ...data, uid, t: fs.serverTimestamp() });
      await mark(code, uid, { bonus: true });
    },
    // Nach Tippschluss ändern sich die Antworten nicht mehr: einmal laden, dann aus dem Speicher.
    async listBonus(code, lock = null) {
      const K = `l26-c:b:${code}`, x = lsGet(K);
      if (x && x.v === (ver[code] || 0) && x.lock === lock) return x.list;
      const q = await fs.getDocs(c("tg", code, "b"));
      const list = q.docs.map((s) => { const y = s.data(); return { uid: y.uid, champ: y.champ, sf: y.sf, nine: y.nine }; });
      lsSet(K, { v: ver[code] || 0, lock, list });
      return list;
    },
    async deleteTip(code, mid) {
      await fs.deleteDoc(d("tg", code, "m", mid, "t", uid));
      await fs.setDoc(d("tg", code, "my", uid), { tips: { [mid]: fs.deleteField() } }, { merge: true });
      await mark(code, uid, { m: { [mid]: fs.deleteField() } });
    },
  };
}

/* ------------------------------------------------------------------ */
/* Lokal (zum Testen): alles in localStorage, ?as=Name wählt den Spieler */
/* ------------------------------------------------------------------ */
/* Demo: fertige Beispiel-Tipprunde mit 5 Testspielern, nur im eigenen Browser */
async function demoStore() {
  const data = await fetch(new URL("tipp-demo.json", import.meta.url)).then((r) => r.json());
  localStorage.setItem("l26-tipp-demo", JSON.stringify(data.store));
  const st = localStore({ KEY: "l26-tipp-demo", as: "Kevin", now: data.now, demo: true }); st.demoCode = data.code; return st;
}

function localStore(o = {}) {
  const KEY = o.KEY || "l26-tipp-local";
  const params = new URLSearchParams(location.search);
  const as = o.as || params.get("as") || "ich";
  const uid = "local-" + as.toLowerCase().replace(/[^a-z0-9]/g, "");
  const clock = o.now ? Date.parse(o.now) : params.get("now") ? Date.parse(params.get("now")) : null;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (x) => { localStorage.setItem(KEY, JSON.stringify(x)); fire(); };
  const subs = new Set();
  const fire = () => subs.forEach((f) => f());
  window.addEventListener("storage", (e) => { if (e.key === KEY) fire(); });
  const g = (code) => { const all = load(); return all[code]; };
  const upd = (code, fn) => { const all = load(); fn(all[code]); save(all); };
  const now = () => clock ?? Date.now();
  const started = (m) => m.locked || (m.start != null && m.start <= now());
  const watch = (fn) => { subs.add(fn); fn(); return () => subs.delete(fn); };

  return {
    kind: o.demo ? "demo" : "local",
    uid,
    userName: as,
    async signIn() {},
    async signOut() {},
    async myGroups() { const all = load(); const out = {}; for (const [k, x] of Object.entries(all)) if (x && x.p && x.p[uid]) out[k] = { name: x.group.name, admin: x.group.admin === uid }; return out; },
    async rememberGroup() {},
    async forgetGroup() {},
    now,
    async getGroup(code) { const x = g(code); return x ? x.group : null; },
    watchGroup(code, cb) { return watch(() => { const x = g(code); cb(x ? x.group : null); }); },
    async createGroup(code, data) {
      const all = load();
      all[code] = { group: { ...data, admin: uid }, m: {}, p: {}, t: {}, b: {} };
      save(all);
    },
    async updateGroup(code, patch) { upd(code, (x) => Object.assign(x.group, patch)); },
    watchMatches(code, cb) { return watch(() => { const x = g(code); cb(x ? Object.values(x.m) : []); }); },
    async putMatches(code, list) { upd(code, (x) => list.forEach((m) => { x.m[m.id] = { ...m }; })); },
    async updateMatches(code, patches) {
      upd(code, (x) => Object.entries(patches).forEach(([id, p]) => Object.assign(x.m[id], p)));
    },
    async deleteMatches(code, ids) { upd(code, (x) => ids.forEach((id) => delete x.m[id])); },
    async bumpVersion() {},
    async resetTips(code, mids, uids) { upd(code, (x) => { x.t = {}; x.b = {}; }); },
    watchPlayers(code, cb) {
      return watch(() => { const x = g(code); cb(x ? Object.entries(x.p).map(([u, v]) => ({ uid: u, ...v })) : []); });
    },
    async join(code, name) { upd(code, (x) => { x.p[uid] = { name }; }); },
    async addBot(code, u, name) { upd(code, (x) => { x.p[u] = { name, bot: true }; }); },
    async setBonusFor(code, u, data) { upd(code, (x) => { x.b[u] = { ...data, uid: u }; }); },
    async removePlayer(code, u) { upd(code, (x) => { delete x.p[u]; }); },
    async getMine(code) {
      const x = g(code); const out = {};
      if (x) for (const [mid, tips] of Object.entries(x.t)) if (tips[uid]) out[mid] = tips[uid];
      return out;
    },
    async setTip(code, mid, s1, s2) {
      const x = g(code);
      if (started(x.m[mid])) throw new Error("Tippschluss");
      upd(code, (y) => { (y.t[mid] = y.t[mid] || {})[uid] = [s1, s2]; });
    },
    async listTips(code, mid) { const x = g(code); return { ...(x.t[mid] || {}) }; },
    async deleteTip(code, mid) {
      const x = g(code);
      if (started(x.m[mid])) throw new Error("Tippschluss");
      upd(code, (y) => { if (y.t[mid]) delete y.t[mid][uid]; });
    },
    async setTipFor(code, mid, u, s1, s2) { upd(code, (y) => { (y.t[mid] = y.t[mid] || {})[u] = [s1, s2]; }); },
    async getBonus(code) { const x = g(code); return x.b[uid] || null; },
    async setBonus(code, data) { upd(code, (x) => { x.b[uid] = { ...data, uid }; }); },
    async listDone(code) { const x = g(code), out = {}; for (const [mid, t] of Object.entries(x.t)) for (const u of Object.keys(t)) (out[u] = out[u] || { m: {}, bonus: false }).m[mid] = true; for (const u of Object.keys(x.b)) (out[u] = out[u] || { m: {}, bonus: false }).bonus = true; return out; },
    async listBonus(code) { const x = g(code); return Object.values(x.b); },
  };
}
