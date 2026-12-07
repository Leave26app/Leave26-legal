// Konto-Knopf oben rechts auf allen Seiten.
import { wasSignedIn, currentUser, myProfile, avatarUrl } from "./l26-auth.js";

const top = document.querySelector(".site-top");
const base = document.documentElement.dataset.base || "";
const profil = base + "/profil/";
const t = (de, en) => (document.documentElement.lang === "en" ? en : de);

function cached() { try { return JSON.parse(localStorage.getItem("l26-me")) || null; } catch (e) { return null; } }
function draw(me) {
  let el = document.getElementById("acct");
  if (!el) { el = document.createElement("a"); el.id = "acct"; el.className = "acct"; el.href = profil; top.insertBefore(el, top.querySelector(".lang")); }
  if (me) {
    el.innerHTML = `<img src="${avatarUrl(me.avatar ?? 0)}" alt="" width="32" height="32"><span>${(me.name || "").replace(/[<>&"]/g, "")}</span>`;
    el.title = t("Mein Profil", "My profile");
    el.classList.add("in");
  } else {
    el.textContent = t("Anmelden", "Sign in");
    el.classList.remove("in");
  }
  if (location.pathname.startsWith(profil)) el.setAttribute("aria-current", "page");
}

if (top) {
  const c = wasSignedIn() ? cached() : null;
  draw(c);
  // Auf Tippspiel und Profil wird Firebase ohnehin geladen: dort immer prüfen.
  const fbPage = /\/(tippspiel|profil)\//.test(location.pathname);
  if (wasSignedIn() || fbPage) {
    currentUser().then(async (u) => {
      if (!u) return draw(null);
      const p = await myProfile().catch(() => null);
      const me = { name: (p && (p.username || p.name)) || (u.displayName || "").split(" ")[0] || t("Profil", "Profile"), avatar: p ? p.avatar : 0 };
      try { localStorage.setItem("l26-me", JSON.stringify(me)); } catch (e) {}
      draw(me);
    }).catch(() => {});
  }
  document.addEventListener("l26:lang", () => draw(wasSignedIn() ? cached() : null));
  document.addEventListener("l26:auth", () => location.reload());
}
