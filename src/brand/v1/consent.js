/* Google Analytics, with consent. Shared by nonfictionhotlist.com and the list site (/brand/v1/consent.js).
 *
 * The page sets up window.gtag and its config inline (no network, no cookies). This file decides whether
 * Google's script loads at all:
 *  - A choice already made (on either site; one cookie on .nonfictionhotlist.com, kept 13 months) is followed.
 *  - Visitors in Europe or the UK (by their time zone) are asked first, with a small card in the corner
 *    that doesn't block the page. Nothing loads until they say yes.
 *  - Elsewhere it loads, unless the browser sends Global Privacy Control, which counts as a no.
 *  - The "don't count me" switch (localStorage skipgc) turns it off with no card.
 * "Cookie settings" in the footer (any [data-cookie-settings]) opens the card again for anyone.
 * Ads features are off: no Google signals, no ad personalisation. GoatCounter is separate and cookie-free.
 */
(function () {
  if (window.nfhConsent) return;
  var NAME = "nfh_consent", YEAR = 60 * 60 * 24 * 395;
  var site = /(^|\.)nonfictionhotlist\.com$/.test(location.hostname) ? "; domain=.nonfictionhotlist.com" : "";
  var ga = (window.nfhGA || "");
  var read = function () { var m = document.cookie.match(/(?:^|;\s*)nfh_consent=(yes|no)/); return m ? m[1] : ""; };
  var write = function (v) { document.cookie = NAME + "=" + v + "; max-age=" + YEAR + "; path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "") + site; };
  var skip = false; try { skip = localStorage.getItem("skipgc") === "t"; } catch (e) {}
  var tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  var askFirst = /^Europe\//.test(tz) || /^Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)$/.test(tz) || /^Asia\/Nicosia$/.test(tz) || /^America\/(Martinique|Guadeloupe|Cayenne)$/.test(tz) || /^Indian\/(Reunion|Mayotte)$/.test(tz) || /^Africa\/Ceuta$/.test(tz);
  var gpc = navigator.globalPrivacyControl === true;

  var loaded = false;
  var load = function () {
    if (loaded || !ga || !window.gtag) return; loaded = true;
    gtag("consent", "update", { analytics_storage: "granted" });
    var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + ga;
    document.head.appendChild(s);
  };
  // Saying no after saying yes: tell Google, and remove its cookies.
  var stop = function () {
    if (window.gtag) gtag("consent", "update", { analytics_storage: "denied" });
    document.cookie.split(";").forEach(function (c) {
      var n = c.split("=")[0].trim();
      if (/^_ga/.test(n)) ["", "; domain=.nonfictionhotlist.com", "; domain=" + location.hostname].forEach(function (d) { document.cookie = n + "=; max-age=0; path=/" + d; });
    });
  };

  var card = null;
  var close = function () { if (card) { card.remove(); card = null; } };
  var choose = function (v) { write(v); close(); if (v === "yes") load(); else stop(); };
  var show = function () {
    if (card) return;
    if (!document.getElementById("nfh-consent-css")) {
      var st = document.createElement("style"); st.id = "nfh-consent-css";
      st.textContent = ".nfh-consent{position:fixed;left:16px;bottom:16px;z-index:1000;max-width:360px;margin-right:16px;padding:18px 20px;border-radius:14px;background:#22382c;color:#fff;font:15px/22px 'Roboto Serif',Georgia,serif;box-shadow:0 8px 28px rgba(0,0,0,.25)}"
        + ".nfh-consent p{margin:0 0 14px}.nfh-consent a{color:inherit;text-underline-offset:3px}"
        + ".nfh-consent__btns{display:flex;gap:8px}.nfh-consent button{flex:1;min-height:44px;border-radius:999px;border:2px solid #fff;background:transparent;color:#fff;font:inherit;cursor:pointer}"
        + ".nfh-consent button:hover,.nfh-consent button:focus-visible{background:#fff;color:#22382c}";
      document.head.appendChild(st);
    }
    card = document.createElement("div");
    card.className = "nfh-consent"; card.setAttribute("role", "region"); card.setAttribute("aria-label", "Cookies");
    card.innerHTML = '<p>Can we use Google Analytics cookies to see which pages people read? Nothing is used for ads. <a href="https://nonfictionhotlist.com/privacy-policy/">Privacy policy</a></p>'
      + '<div class="nfh-consent__btns"><button type="button" data-v="yes">Okay</button><button type="button" data-v="no">No thanks</button></div>';
    card.addEventListener("click", function (e) { var b = e.target.closest("button[data-v]"); if (b) choose(b.getAttribute("data-v")); });
    document.body.appendChild(card);
  };
  window.nfhConsent = { show: show };
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-cookie-settings]");
    if (t) { e.preventDefault(); show(); }
  });

  if (skip) return;
  var choice = read();
  if (choice === "yes") load();
  else if (choice === "no") return;
  else if (askFirst) { if (document.body) show(); else document.addEventListener("DOMContentLoaded", show); }
  else if (!gpc) load();
})();
