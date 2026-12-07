// Leave26 Webseite – gemeinsame Anmeldung (Google über Firebase Auth).
// Dasselbe Firebase-Konto wie in der App und im Tippspiel.
// Die Firebase-Bibliothek wird erst geladen, wenn sie gebraucht wird.

const SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
const FLAG = "l26-signed";
let fb = null;
let FB = null; // fertig geladenes Firebase, damit die Anmeldung direkt im Klick starten kann

export function wasSignedIn() {
  try { return localStorage.getItem(FLAG) === "1"; } catch (e) { return false; }
}
function mark(on) {
  try { on ? localStorage.setItem(FLAG, "1") : (localStorage.removeItem(FLAG), localStorage.removeItem("l26-me")); } catch (e) {}
}

export function firebase() {
  if (!fb) fb = (async () => {
    const cfg = window.L26_FIREBASE;
    if (!cfg || !cfg.apiKey) throw new Error("Firebase ist nicht eingerichtet.");
    const [appM, auth, fs] = await Promise.all([
      import(SDK + "firebase-app.js"),
      import(SDK + "firebase-auth.js"),
      import(SDK + "firebase-firestore.js"),
    ]);
    // Name "l26-tipp" beibehalten: daran hängt die gespeicherte Anmeldung.
    const app = appM.getApps().find((x) => x.name === "l26-tipp") || appM.initializeApp(cfg, "l26-tipp");
    const a = auth.getAuth(app);
    const db = fs.getFirestore(app);
    await auth.getRedirectResult(a).catch(() => null);
    const user = await new Promise((res) => { const off = auth.onAuthStateChanged(a, (u) => { off(); res(u); }); });
    mark(!!user);
    FB = { app, auth, a, fs, db, user };
    return FB;
  })();
  return fb;
}

export async function currentUser() { return (await firebase()).user; }

// Anmeldung nur per Pop-up. Die Weiterleitung (signInWithRedirect) funktioniert in Safari,
// Firefox und neuerem Chrome nicht, weil der Browser den Speicher der Firebase-Domain trennt
// („missing initial state“). Wichtig: Das Pop-up muss direkt im Klick geöffnet werden,
// sonst blockiert Safari es – deshalb hier kein await vor signInWithPopup.
export function signIn() {
  if (!FB) return firebase().then(() => popup());
  return popup();
}
function popup() {
  const { auth, a } = FB;
  const p = new auth.GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  return auth.signInWithPopup(a, p).then(() => mark(true), (e) => {
    const err = new Error(e.message); err.code = e.code;
    if (e.code === "auth/popup-blocked") err.code = "popup-blocked";
    if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request" || e.code === "auth/user-cancelled") err.code = "closed";
    throw err;
  });
}

// Verständliche Meldung für Anmeldefehler (null = nichts anzeigen).
export function signInError(e) {
  if (!e) return null;
  if (e.code === "closed") return null;
  if (e.code === "popup-blocked") return "Das Anmeldefenster wurde blockiert. Erlaube Pop-ups für diese Seite (Safari: Einstellungen → Safari → Pop-ups blockieren aus) und tippe nochmal auf „Mit Google anmelden“.";
  if (e.code === "auth/unauthorized-domain") return "Diese Adresse ist für die Anmeldung noch nicht freigegeben.";
  if (e.code === "auth/network-request-failed") return "Keine Verbindung. Prüf dein Internet und versuch es nochmal.";
  return "Anmeldung fehlgeschlagen (" + (e.code || e.message) + "). Versuch es nochmal oder öffne die Seite direkt in Safari oder Chrome.";
}

export async function signOut() {
  const { auth, a } = await firebase();
  await auth.signOut(a); mark(false);
  try { localStorage.removeItem("l26-tipp-code"); } catch (e) {}
}

// Öffentliches Profil aus der App (profiles/{uid}); null, wenn keins.
export async function myProfile() {
  const { fs, db, user } = await firebase();
  if (!user) return null;
  const s = await fs.getDoc(fs.doc(db, "profiles", user.uid)).catch(() => null);
  return s && s.exists() ? s.data() : null;
}

// Eigene Tipprunden (tu/{uid}).
export async function myGroups() {
  const { fs, db, user } = await firebase();
  if (!user) return {};
  const s = await fs.getDoc(fs.doc(db, "tu", user.uid)).catch(() => null);
  return s && s.exists() ? s.data().groups || {} : {};
}

export const AVATARS = { 0: "fox_classic", 1: "fox_cyber", 2: "fox_arctic", 3: "fox_neon", 4: "fox_ember", 20: "beer", 21: "trophy", 22: "maximum", 23: "madhouse", 24: "washing_machine", 25: "bag_o_nuts", 26: "shanghai", 27: "champagne", 28: "big_fish", 29: "night_shift", 30: "hattrick", 31: "oche", 32: "chalkboard", 33: "golden_nine", 34: "sniper", 35: "tops_tops", 36: "gout" };
const STD = ["fox_classic", "fox_cyber", "fox_arctic", "fox_neon", "fox_ember"];
export function avatarUrl(id) {
  const key = AVATARS[id] || STD[Math.abs(id | 0) % 5];
  return new URL(`avatars/${key}.webp`, import.meta.url).href;
}
