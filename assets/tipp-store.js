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
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(SDK + "firebase-app.js"),
    import(SDK + "firebase-auth.js"),
    import(SDK + "firebase-firestore.js"),
  ]);
  const app = initializeApp(cfg, "l26-tipp");
  const a = auth.getAuth(app);
  const db = fs.getFirestore(app);
  // Anmeldung mit Google (dasselbe Konto wie in der App).
  await auth.getRedirectResult(a).catch(() => null);
  const user = await new Promise((res) => {
    const off = auth.onAuthStateChanged(a, (u) => { off(); res(u); });
  });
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

  return {
    kind: "firestore",
    uid,
    userName: user ? user.displayName || "" : "",
    email: user ? user.email || "" : "",
    async signIn() {
      const p = new auth.GoogleAuthProvider();
      p.setCustomParameters({ prompt: "select_account" });
      try { await auth.signInWithPopup(a, p); }
      catch (e) {
        if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") await auth.signInWithRedirect(a, p);
        else throw e;
      }
    },
    async signOut() { await auth.signOut(a); },
    now: () => Date.now(),
    async getGroup(code) {
      const s = await fs.getDoc(d("tg", code));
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
    watchMatches(code, cb) {
      return fs.onSnapshot(c("tg", code, "m"), (q) => cb(q.docs.map(fromMatch)));
    },
    async putMatches(code, list) {
      for (let i = 0; i < list.length; i += 400) {
        const b = fs.writeBatch(db);
        for (const m of list.slice(i, i + 400)) {
          const { id, ...rest } = m;
          b.set(d("tg", code, "m", id), { ...rest, start: ts(rest.start ?? null) });
        }
        await b.commit();
      }
    },
    async updateMatches(code, patches) {
      const b = fs.writeBatch(db);
      for (const [id, patch] of Object.entries(patches)) {
        const p = { ...patch };
        if ("start" in p) p.start = ts(p.start);
        b.update(d("tg", code, "m", id), p);
      }
      await b.commit();
    },
    async resetTips(code, mids, uids) {
      const refs = [];
      for (const u of uids) { refs.push(d("tg", code, "my", u), d("tg", code, "b", u)); for (const m of mids) refs.push(d("tg", code, "m", m, "t", u)); }
      for (let i = 0; i < refs.length; i += 400) { const b = fs.writeBatch(db); refs.slice(i, i + 400).forEach((r) => b.delete(r)); await b.commit(); }
    },
    async deleteMatches(code, ids) {
      const b = fs.writeBatch(db);
      for (const id of ids) b.delete(d("tg", code, "m", id));
      await b.commit();
    },
    watchPlayers(code, cb) {
      return fs.onSnapshot(c("tg", code, "p"), (q) => cb(q.docs.map((s) => ({ uid: s.id, ...s.data() }))));
    },
    async join(code, name) {
      await fs.setDoc(d("tg", code, "p", uid), { name, t: fs.serverTimestamp() });
    },
    async removePlayer(code, u) { await fs.deleteDoc(d("tg", code, "p", u)); },
    async getMine(code) {
      const s = await fs.getDoc(d("tg", code, "my", uid));
      return s.exists() ? s.data().tips || {} : {};
    },
    async setTip(code, mid, s1, s2) {
      await fs.setDoc(d("tg", code, "m", mid, "t", uid), { uid, s1, s2, t: fs.serverTimestamp() });
      await fs.setDoc(d("tg", code, "my", uid), { tips: { [mid]: [s1, s2] } }, { merge: true });
    },
    async setTipFor(code, mid, u, s1, s2) {
      await fs.setDoc(d("tg", code, "m", mid, "t", u), { uid: u, s1, s2, by: "admin", t: fs.serverTimestamp() });
    },
    async listTips(code, mid) {
      const q = await fs.getDocs(c("tg", code, "m", mid, "t"));
      const out = {};
      q.forEach((s) => { const x = s.data(); out[s.id] = [x.s1, x.s2]; });
      return out;
    },
    async getBonus(code) {
      const s = await fs.getDoc(d("tg", code, "b", uid));
      return s.exists() ? s.data() : null;
    },
    async setBonus(code, data) {
      await fs.setDoc(d("tg", code, "b", uid), { ...data, uid, t: fs.serverTimestamp() });
    },
    async listBonus(code) {
      const q = await fs.getDocs(c("tg", code, "b"));
      return q.docs.map((s) => s.data());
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
    async resetTips(code, mids, uids) { upd(code, (x) => { x.t = {}; x.b = {}; }); },
    watchPlayers(code, cb) {
      return watch(() => { const x = g(code); cb(x ? Object.entries(x.p).map(([u, v]) => ({ uid: u, ...v })) : []); });
    },
    async join(code, name) { upd(code, (x) => { x.p[uid] = { name }; }); },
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
    async setTipFor(code, mid, u, s1, s2) { upd(code, (y) => { (y.t[mid] = y.t[mid] || {})[u] = [s1, s2]; }); },
    async getBonus(code) { const x = g(code); return x.b[uid] || null; },
    async setBonus(code, data) { upd(code, (x) => { x.b[uid] = { ...data, uid }; }); },
    async listBonus(code) { const x = g(code); return Object.values(x.b); },
  };
}
