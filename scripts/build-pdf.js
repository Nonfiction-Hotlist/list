// Builds the-<ordinal>-nonfiction-hotlist.pdf from the same SITE/PROJECTS data the microsite uses.
// Run: npm run pdf   (writes site/<ordinal>/the-<ordinal>-nonfiction-hotlist.pdf)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const YR = require("./year");

const REPO = YR.REPO;
const ROOT = YR.OUT;
const site = fs.readFileSync(YR.PAGE, "utf8");
const script = site.match(/<script>([\s\S]*?)<\/script>/)[1];
const dataSrc = script.slice(script.indexOf("const SITE ="), script.indexOf("/* ============================================================\n   Rendering."));
const { SITE, PROJECTS } = new Function(dataSrc + "; return { SITE, PROJECTS };")();
// The laurel branch drawing is shared with the site.
const branchSrc = script.slice(script.indexOf("const BRANCH = ("), script.indexOf("})();", script.indexOf("const BRANCH = (")) + 5);
const BRANCH = new Function(branchSrc + "; return BRANCH;")();
// So is the count of projects by format.
const { formatCounts } = new Function("PROJECTS", script.slice(script.indexOf("const FORMATS ="), script.indexOf("function renderCover()")) + "; return { formatCounts };")(PROJECTS);
const branch = (cls = "") => `<svg class="${cls}" viewBox="0 0 22 60">${BRANCH}</svg>`;
const laurels = list => (list || []).length ? `<ul class="laurels">${list.map(l => `<li>${branch()}<div>${l.note ? `<small>${esc(l.note)}</small>` : ""}<b>${esc(l.event)}</b>${l.year ? `<span>${l.year}</span>` : ""}</div>${branch("r")}</li>`).join("")}</ul>` : "";

// The brand kit's fonts (copied from the website by scripts/fetch-brand.js): League Spartan Bold and the
// variable Roboto Serif, the same files the site uses.
const KIT = path.join(REPO, "src", "brand", "v1");
const font = (fam, file, w, style = "normal", range = "") =>
  `@font-face{font-family:"${fam}";src:url("file://${KIT}/fonts/${file}") format("woff2");font-weight:${w};font-style:${style};${range}}`;
const fonts = [
  font("Spartan", "LeagueSpartan-Bold.woff2", 700),
  font("Serif", "RobotoSerif-var.woff2", "100 900"), font("Serif", "RobotoSerif-var-Italic.woff2", "100 900", "italic"),
  font("Serif", "RobotoSerif-var-ext.woff2", "100 900", "normal", "unicode-range:U+0100-024F;"),
  font("Serif", "RobotoSerif-var-Italic-ext.woff2", "100 900", "italic", "unicode-range:U+0100-024F;"),
].join("\n");
const LOGO_WHITE = `file://${KIT}/logos/wordmark-stacked-white.svg`;
const EDITION = { 2025: "first edition", 2026: "second edition", 2027: "third edition" }[SITE.year] || `${SITE.year} edition`;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const pad = n => String(n).padStart(2, "0");
const imgCache = new Map();
const img = p => {
  if (imgCache.has(p)) return imgCache.get(p);
  const f = path.join(ROOT, p);
  let uri = `file://${f}`;
  if (fs.existsSync(f)) {
    const mime = /\.png$/i.test(p) ? "image/png" : "image/jpeg";
    uri = `data:${mime};base64,${fs.readFileSync(f).toString("base64")}`;
  }
  imgCache.set(p, uri);
  return uri;
};
const PER = SITE.PER_PAGE;
const PAGES = Math.ceil(PROJECTS.length / PER);
const Y = SITE.year;
const O = SITE.ordinal || Y;   // the edition's name, "2nd"

function folio(label, n) {
  return `<div class="folio"><span>the ${O} nonfiction hotlist.</span><span>${label ? esc(label) + " · " : ""}${pad(n)}</span></div>`;
}
let pageNo = 0;
const next = () => ++pageNo;

const sheets = [];

// Cover
next();
sheets.push(`<section class="sheet cover front">
  <div class="yr${String(Y) === "2025" ? " w" : ""}"><span>${O}</span><span>NFH</span></div>
  <div class="front-in">
    <h1 class="wm">the ${O}<br>nonfiction<br>hotlist.</h1>
    ${(SITE.process && SITE.process.lede || [SITE.intro]).map(t => `<p class="cover-lede">${esc(t)}</p>`).join("")}
  </div>
</section>`);

// About, two sheets (the site's about page)
const W = SITE.welcome;
const N = String(PROJECTS.length);
// **double asterisks** mark the highlight, as on the site; a leading number inside one is set bold.
const hi = t => esc(t).replace(/\*\*(.+?)\*\*/g, (_, inner) => `<span class="hi">${inner.replace(/^(\d[\d,]*)(\s)/, "<b>$1</b>$2")}</span>`);
const merits = `<ul class="criteria">${W.criteria.map(c => `<li>${esc(c)}</li>`).join("")}</ul><p>${esc(W.selection)}</p>`;

// How the list was made, in big outlined type; the selected projects in solid white. (The site tells the same
// story with moving dots.) Only for a year with a "process" in years.json.
const M = SITE.process;
if (M) {
  const listOf = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const year = t => t.match(/\d{4}$/), from = year(M.opened) && year(M.closed) && year(M.opened)[0] === year(M.closed)[0] ? M.opened.replace(/ \d{4}$/, "") : M.opened;
  const line = (big, text, on) => `<li><b class="ln${on ? " on" : ""}">${esc(big)}</b><p>${esc(text)}</p></li>`;
  sheets.push(`<section class="sheet made" id="made">
  <ol>
    ${line(`${M.submissions} submissions`, `Sent in between ${from} and ${M.closed}.`)}
    ${line(`${M.reviewers} reviewers`, `Working through them in the ${M.reviewed.replace(/ \d{4}$/, "").toLowerCase()}.`)}
    ${line(`${M.reviews} reviews`, `Looking for ${listOf(W.criteria.map(c => c.toLowerCase()))}.`)}
    ${line(`${N} projects`, `Announced in ${M.announced}: ${listOf(formatCounts().map(f => f.join(" ")))}.`, true)}
  </ol>
  <div class="made-merits"><h3>selected on their merits</h3><div>${merits}</div></div>
  ${folio("", next())}
</section>`);
}

// Every project with an image, six to a row as on the site. So the grid ends on a full row,
// the first tile or two run two columns wide, using the film's wider hero picture.
const mosaicImgs = PROJECTS.filter(p => p.key), wideN = (6 - mosaicImgs.length % 6) % 6;
sheets.push(`<section class="sheet light wel1" id="welcome">
  <div class="mosaic">${mosaicImgs.map((p, i) => i < wideN ? `<a class="w" href="#${p.slug}"><img src="${img(p.hero || p.key)}"></a>` : `<a href="#${p.slug}"><img src="${img(p.key)}"></a>`).join("")}</div>
  <div class="wel-body">
    <h2>${esc(W.heading.replace(/^welcome to/i, "about"))}</h2>
    <div class="lede">${W.lede.map(t => `<p>${hi(t)}</p>`).join("")}</div>
    <div class="wrow"><div class="lbl">our invitation</div><div>${W.invitation.map(t => `<p>${hi(t)}</p>`).join("")}</div></div>
  </div>
  ${folio("", next())}
</section>`);
sheets.push(`<section class="sheet light wel2${M ? " open" : ""}" id="why">
  <div class="why">
    <h2>${esc(W.whyHeading)}</h2>
    <div>${W.why.map(t => `<p>${hi(t)}</p>`).join("")}</div>
  </div>
  ${M ? "" : `<div class="select">
    <div class="big">${N}<small>projects selected from<br>hundreds of submissions</small></div>
    <div>
      <div class="lbl">selected on their merits</div>
      ${merits}
    </div>
  </div>`}
  <div class="lbl dk">how to use this list</div>
  <ol class="steps">${W.how.map(([h, t], i) => `<li><span class="k">${pad(i + 1)}</span><b>${esc(h)}</b><span>${esc(t)}</span></li>`).join("")}</ol>
  <p class="close">${hi(W.close)}</p>
  ${folio("", next())}
</section>`);

// Index
sheets.push(`<section class="sheet light index">
  <h2>index</h2>
  <ol class="toc">${PROJECTS.map((p, i) => `<li><a href="#${p.slug}"><span class="n">${pad(i + 1)}</span><span class="t">${esc(p.title)}</span><span class="f">${esc(p.format)}</span></a></li>`).join("")}</ol>
  ${folio("", next())}
</section>`);

// Grid pages
for (let n = 1; n <= PAGES; n++) {
  const start = (n - 1) * PER;
  const items = PROJECTS.slice(start, start + PER);
  sheets.push(`<section class="sheet light grid-page">
    <div class="gp-head"><h2>projects</h2><span>${pad(start + 1)}–${pad(start + items.length)} of ${PROJECTS.length}</span></div>
    <div class="grid">${items.map((p, i) => `<a class="card" href="#${p.slug}">
      ${p.key ? `<div class="kimg"><img src="${img(p.key)}"></div>` : `<div class="kimg ph t${(start + i) % 3}"><span>${esc(p.title)}</span></div>`}
      <span class="meta">${esc(p.format)}</span>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.logline)}</p>
      ${(p.laurels || []).length ? `<span class="accolade">${branch()}<span><b>${esc(p.laurels[0].note || "Official Selection")}</b>, ${esc(p.laurels[0].event)}${p.laurels[0].year ? " " + p.laurels[0].year : ""}${p.laurels.length > 1 ? ` +${p.laurels.length - 1} more` : ""}</span></span>` : ""}
    </a>`).join("")}</div>
    ${folio("Projects", next())}
  </section>`);
}

// Project pages
PROJECTS.forEach((p, i) => {
  const stills = p.gallery ? p.gallery.slice(0, 2) : (p.stills || []).slice(1, 3);
  // The still as it is (no overlay), then the label and title on white.
  const hero = p.hero
    ? `<div class="hero"><img src="${img(p.hero)}" style="object-position:${p.focus ?? 50}% ${p.focusY ?? 50}%"></div>`
    : `<div class="hero ph t${i % 3}"><span>${esc(p.title)}</span></div>`;
  const links = p.links.length
    ? `<ul class="links">${p.links.map(([l, u]) => `<li><a href="${esc(u)}">${esc(l)}</a></li>`).join("")}</ul>` : "";
  sheets.push(`<section class="sheet light project" id="${p.slug}">
    ${hero}
    <div class="pbody">
      <div class="ptitle"><span class="pn">${esc(p.format)} · ${pad(i + 1)} of ${PROJECTS.length}</span><h1>${esc(p.title)}</h1><p class="logline">${esc(p.logline)}</p>${laurels(p.laurels)}</div>
      <div class="cols fit">
        <div class="main">
          <h4>Summary</h4>
          <div class="prose">${p.summary.split(/\n\n+/).map(t => `<p>${esc(t)}</p>`).join("")}</div>
          ${(p.updates || []).length ? `<h4>News</h4><ul class="news">${p.updates.slice(0, 3).map(u => `<li><time>${esc(u.date)}</time><span>${esc(u.text)}${u.url ? ` <a href="${esc(u.url)}">${esc(u.source || "Source")}</a>` : ""}</span></li>`).join("")}</ul>` : ""}
          <h4>Creative team</h4>
          <ul class="team">${p.team.map(([n, r]) => `<li><b>${esc(n)}</b> ${esc(r)}</li>`).join("")}</ul>
          ${stills.length ? `<div class="stills">${stills.map(([s]) => `<div><img src="${img(s)}"></div>`).join("")}</div>` : ""}
        </div>
        <div class="side">
          ${p.watch && p.watchLabel ? `<a class="watch" href="${esc(p.watch)}">${esc(p.watchLabel)} ↗</a>` : ""}
          <dl class="facts">
            <div><dt>Format</dt><dd>${esc(p.format)}</dd></div>
            <div><dt>Status</dt><dd>${esc(p.status)}</dd></div>
            <div><dt>Contact</dt><dd>${esc(p.contact)}</dd></div>
          </dl>
          <h4>How to help</h4>
          <ul class="needs">${p.help.map(h => `<li>${esc(h)}</li>`).join("")}</ul>
          ${links || p.onRequest ? `<h4>Links</h4>${links}${p.onRequest ? `<p class="req">${esc(p.onRequest)}</p>` : ""}` : ""}
        </div>
      </div>
    </div>
    <div class="folio"><span><a href="#p${Math.floor(i / PER) + 1}">the ${O} nonfiction hotlist.</a></span><span>${pad(next())}</span></div>
  </section>`);
});

// Back cover
next();
sheets.push(`<section class="sheet cover back">
  <img class="logo" src="${LOGO_WHITE}" alt="nonfiction hotlist.">
  <h2>now the work begins.</h2>
  <p class="cover-lede">This document is meant to be used. These projects are meant to be made.</p>
  <p class="contact">info@nonfictionhotlist.com &nbsp;·&nbsp; nonfictionhotlist.com</p>
</section>`);

// Give grid pages anchors for "back to grid" links
let gi = 0;
const html = `<!doctype html><html><head><meta charset="utf-8"><title>The ${O} Nonfiction Hotlist</title><style>
${fonts}
@page { size: 8.5in 11in; margin: 0; }
/* The Nonfiction Hotlist design (as on the website and list pages): white sheets, black cover with the outlined
   year, green panels, lowercase League Spartan display, Roboto Serif text, 10pt card corners, no grey, no shadows. */
:root { --white:#fff; --black:#000; --forest:#3a5a40; --pine-deep:#1a2821; --green:#588257; --rule:#d5ddd6; --mint:#c9e3ca; --green-label:#8fbf90; --muted:#4d5a50;
  --g-text: linear-gradient(135deg, #588257 0%, #3a5a40 100%); --g-green: linear-gradient(135deg, #5c965e 0%, #45684d 100%); --g-forest: linear-gradient(135deg, #1a2821 0%, #324d3f 100%);
  --overlay: linear-gradient(135deg, rgba(92,150,94,.88) 0%, rgba(69,104,77,.92) 60%, rgba(26,40,33,.95) 100%); --fs: 9.4pt; }
* { box-sizing:border-box; margin:0; padding:0; }
html { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
body { font-family:"Serif",Georgia,serif; color:var(--black); }
a { color:inherit; text-decoration:none; }
.sheet { width:8.5in; height:11in; position:relative; overflow:hidden; page-break-after:always; break-after:page; background:var(--white); }
.sheet:last-child { page-break-after:auto; }
.light { padding:0.7in 0.7in 0.9in; }
.folio { position:absolute; left:0.7in; right:0.7in; bottom:0.42in; display:flex; justify-content:space-between; font:700 7.5pt "Spartan",sans-serif; letter-spacing:.12em; color:var(--forest); }
h2 { font:700 44pt/0.92 "Spartan",sans-serif; letter-spacing:-.03em; text-transform:lowercase; margin-bottom:0.3in; }
.lbl { font:700 7.5pt/1.3 "Spartan",sans-serif; letter-spacing:.12em; text-transform:lowercase; color:var(--forest); padding-top:.2em; }

/* Front cover: black, the outlined edition mark ("2nd" over "NFH") up top (white for 2025, green after), edition label, big lowercase title */
.cover { color:var(--white); }
.front { background:var(--black); }
.front .yr { position:absolute; right:-0.25in; top:-0.4in; text-align:right; text-transform:uppercase; font:700 210pt/0.8 "Spartan",sans-serif; letter-spacing:-.05em; color:transparent; -webkit-text-stroke:1.6pt var(--green); }
.front .yr { color:var(--black); -webkit-text-stroke-width:3.2pt; paint-order:stroke fill; } /* outside edge only: a black fill painted over a doubled stroke hides the lines where League Spartan's letter shapes overlap */
.front .yr span { display:block; }   /* the edition mark: "2nd" over "NFH" */
.front .yr.w { -webkit-text-stroke-color:var(--white); }
.front-in { position:absolute; left:0.7in; right:0.7in; bottom:0.9in; }
.front .lbl { color:var(--green-label); margin-bottom:0.18in; }
.front .wm { font:700 78pt/0.86 "Spartan",sans-serif; letter-spacing:-.035em; text-transform:lowercase; }
.front .cover-lede { font:400 13.5pt/1.42 "Serif",serif; max-width:5.4in; margin-top:0.36in; }
.front .cover-lede + .cover-lede { margin-top:0.12in; }
/* How the list was made: black, the numbers outlined like the cover's edition mark, the merits in the green panel at the foot */
.made { background:var(--black); color:var(--white); padding:0.75in 0.7in 0; }
.made ol { list-style:none; display:grid; gap:0.42in; }
.made .ln { display:block; font:700 70pt/0.86 "Spartan",sans-serif; letter-spacing:-.045em; text-transform:lowercase; white-space:nowrap; color:var(--black); -webkit-text-stroke:2.4pt #5c965e; paint-order:stroke fill; }
.made .ln.on { color:var(--white); -webkit-text-stroke:0; }
.made li p { font-size:10.5pt; line-height:1.45; margin-top:0.06in; max-width:6.2in; }
.made-merits { position:absolute; left:0; right:0; bottom:0; background:var(--g-text); padding:0.34in 0.7in 0.86in; display:grid; grid-template-columns:2.2in 1fr; gap:0.35in; }
.made-merits h3 { font:700 21pt/1 "Spartan",sans-serif; letter-spacing:-.015em; text-transform:lowercase; }
.made-merits p { font-size:10pt; line-height:1.5; }
.made .folio { color:var(--white); }
/* Back cover: the stacked white wordmark on the green gradient */
.back { background:var(--g-green); display:flex; flex-direction:column; justify-content:center; padding:0 0.9in; }
.back .logo { width:3.4in; height:auto; }
.back .cover-lede { font:700 20pt/1.15 "Spartan",sans-serif; letter-spacing:-.01em; text-transform:lowercase; max-width:5.2in; margin-top:0.5in; }
.back .logo { width:1.7in; }
.back h2 { font-size:72pt; line-height:.88; margin:0.7in 0 0; }
.back h2 + .cover-lede { margin-top:0.3in; }
.back .contact { font:400 11pt "Serif",serif; margin-top:0.2in; }

/* Welcome */
.wel1 { padding:0; }
.mosaic { display:grid; grid-template-columns:repeat(6,1fr); gap:4px; padding:0.5in 0.7in 0; }
.mosaic a { aspect-ratio:3/2; overflow:hidden; display:block; border-radius:5pt; background:var(--pine-deep); position:relative; }
.mosaic a.w { grid-column:span 2; aspect-ratio:auto; }
.mosaic img { width:100%; height:100%; object-fit:cover; display:block; }
.mosaic a.w img { position:absolute; inset:0; }
.wel-body { padding:0.42in 0.7in 0; }
.wel1 h2 { font-size:42pt; color:var(--forest); margin-bottom:0.24in; max-width:6.6in; }
.lede p { font:500 14.5pt/1.42 "Serif",serif; margin-bottom:0.12in; max-width:6.6in; }
.lede p:last-child { font-weight:400; font-size:12pt; color:var(--forest); }
.lede b { font:700 1.05em "Spartan",sans-serif; }
.hi { background:linear-gradient(transparent 55%, rgba(92,150,94,.32) 55%, rgba(92,150,94,.32) 92%, transparent 92%); padding:0 .05em; -webkit-box-decoration-break:clone; box-decoration-break:clone; }
.wrow { display:grid; grid-template-columns:1.5in 1fr; gap:0.3in; background:var(--g-text); color:var(--white); padding:0.3in 0.32in; margin-top:0.32in; font-size:10.5pt; line-height:1.55; }
.wrow .lbl { color:var(--mint); }
.wrow .hi { background:linear-gradient(transparent 55%, rgba(255,255,255,.22) 55%, rgba(255,255,255,.22) 92%, transparent 92%); }
.wrow p { margin-bottom:0.6em; }
.wrow p:last-child { margin:0; }
.why { display:grid; grid-template-columns:2.2in 1fr; gap:0.3in; margin-bottom:0.3in; }
.why h2 { font-size:34pt; color:var(--forest); margin:0; }
.why p { font-size:10pt; line-height:1.55; margin-bottom:0.7em; }
.why p:first-child { font-size:12pt; line-height:1.45; font-weight:500; }
.select { display:grid; grid-template-columns:2.2in 1fr; gap:0.3in; background:var(--g-text); color:var(--white); padding:0.32in; }
.select .lbl { color:var(--mint); }
.select .big { font:700 80pt/0.82 "Spartan",sans-serif; letter-spacing:-.04em; }
.select .big small { display:block; font:700 7.5pt/1.5 "Spartan",sans-serif; letter-spacing:.12em; text-transform:lowercase; color:var(--mint); margin-top:0.16in; }
.criteria { list-style:none; display:flex; flex-wrap:wrap; gap:0.06in; margin:0.1in 0 0.14in; }
.criteria li { font:700 10pt "Spartan",sans-serif; text-transform:lowercase; border:1.2pt solid var(--white); border-radius:99px; padding:0.05in 0.13in; }
.select p { font-size:9.5pt; line-height:1.5; }
.lbl.dk { margin-top:0.3in; }
.steps { list-style:none; display:grid; grid-template-columns:repeat(4,1fr); gap:0.08in; margin-top:0.1in; }
.steps li { padding:0.14in; display:flex; flex-direction:column; gap:0.05in; border:0.75pt solid var(--rule); border-radius:10pt; }
.steps .k { font:700 7.5pt "Spartan",sans-serif; letter-spacing:.12em; color:var(--forest); }
.steps b { font:700 12pt/1.05 "Spartan",sans-serif; text-transform:lowercase; }
.steps span:last-child { font-size:9pt; line-height:1.45; color:var(--muted); }
.close { font:700 18pt/1.12 "Spartan",sans-serif; letter-spacing:-.01em; text-transform:lowercase; color:var(--forest); margin-top:0.36in; max-width:6.4in; }
/* Without the selection panel (it's on the numbers page) this sheet has room to breathe */
.wel2.open .why { margin-bottom:0.42in; }
.wel2.open .why h2 { font-size:42pt; }
.wel2.open .why { grid-template-columns:2.6in 1fr; }
.wel2.open .why p { font-size:11.5pt; }
.wel2.open .why p:first-child { font-size:13pt; }
.wel2.open .steps { grid-template-columns:repeat(2,1fr); gap:0.1in; }
.wel2.open .steps li { padding:0.2in; }
.wel2.open .steps b { font-size:16pt; }
.wel2.open .steps span:last-child { font-size:10.5pt; }
.wel2.open .close { font-size:20pt; max-width:none; margin-top:0.4in; }

/* Index */
.index h2 { color:var(--black); }
.toc { list-style:none; }
.toc a { display:grid; grid-template-columns:0.4in 1fr auto; gap:0.1in; padding:0.07in 0; border-bottom:0.75pt solid var(--rule); align-items:baseline; }
.toc .n { font:700 7.5pt "Spartan",sans-serif; letter-spacing:.12em; color:var(--forest); }
.toc .t { font:italic 600 12.5pt "Serif",serif; }
.toc .f { font:700 7pt "Spartan",sans-serif; text-transform:lowercase; letter-spacing:.1em; color:var(--forest); }

/* Grid pages: poster cards */
.gp-head { display:flex; justify-content:space-between; align-items:baseline; }
.gp-head span { font:700 8pt "Spartan",sans-serif; letter-spacing:.12em; color:var(--forest); }
.grid { display:grid; grid-template-columns:1fr 1fr; gap:0.18in; }
.card { display:block; border:0.75pt solid var(--rule); border-radius:10pt; padding:0.09in 0.09in 0.16in; }
.card > :not(.kimg) { margin-left:0.06in; margin-right:0.06in; }
.kimg { aspect-ratio:3/2; overflow:hidden; border-radius:6pt; margin-bottom:0.1in; }
.kimg img, .hero img, .stills img { width:100%; height:100%; object-fit:cover; display:block; }
.ph { display:flex; align-items:flex-end; padding:0.16in; font:700 18pt/0.92 "Spartan",sans-serif; text-transform:lowercase; letter-spacing:-.02em; color:var(--white); }
.ph.t0 { background:var(--g-forest); }
.ph.t1 { background:var(--g-text); }
.ph.t2 { background:var(--black); }
.card .meta { display:inline-block; font:700 7pt "Spartan",sans-serif; text-transform:lowercase; color:var(--forest); border:1pt solid var(--forest); border-radius:99px; padding:0.02in 0.08in; }
.card h3 { font:italic 600 13pt/1.15 "Serif",serif; margin:0.07in 0.06in 0.05in; }
.card p { font-size:8.6pt; line-height:1.45; }
.card .accolade { display:flex; gap:0.05in; align-items:center; margin-top:0.07in; font:700 7pt "Spartan",sans-serif; color:var(--forest); }
.card .accolade svg { width:0.07in; height:0.19in; flex:none; }
.card .accolade b { color:var(--black); }

/* Project pages: the still full-bleed at the top, then the label and title on white */
.project { padding:0; }
.project .hero { height:3.2in; background:var(--pine-deep); }
.project .hero.ph { font-size:44pt; padding:0.5in 0.7in; }
.pn { font:700 7.5pt "Spartan",sans-serif; letter-spacing:.12em; text-transform:lowercase; color:var(--forest); }
.project h1 { font:700 30pt/0.92 "Spartan",sans-serif; letter-spacing:-.03em; text-transform:lowercase; margin:0.06in 0 0.1in; }
.pbody { padding:0.26in 0.7in 0; }
.logline { font:400 12.5pt/1.38 "Serif",serif; margin-bottom:0.16in; max-width:6.6in; }
.cols { display:grid; grid-template-columns:1fr 2.3in; gap:0.32in; font-size:var(--fs); line-height:1.5; }
.project h4 { font:700 7pt "Spartan",sans-serif; text-transform:lowercase; letter-spacing:.12em; color:var(--forest); margin:0 0 0.06in; }
.project .prose p { margin-bottom:0.55em; }
.main h4:not(:first-child), .side h4 { margin-top:0.16in; }
.team { list-style:none; }
.team li { margin-bottom:0.02in; }
.team b { font:700 1em "Spartan",sans-serif; text-transform:lowercase; }
.stills { display:grid; grid-template-columns:1fr 1fr; gap:0.12in; margin-top:0.16in; }
.stills div { aspect-ratio:3/2; overflow:hidden; border-radius:8pt; }
.facts div { display:grid; gap:0.02in; padding-bottom:0.08in; }
.facts dt { font:700 6.8pt "Spartan",sans-serif; text-transform:lowercase; letter-spacing:.12em; color:var(--forest); }
.facts dd { overflow-wrap:anywhere; }
.watch { display:block; margin-bottom:0.1in; padding:0.06in 0.1in; border-radius:6pt; background:var(--forest); color:var(--white); font:700 8pt/1.2 "Spartan",sans-serif; text-transform:lowercase; text-align:center; }
/* How to help: forest pills */
.needs { list-style:none; display:flex; flex-wrap:wrap; gap:0.05in; }
.needs li { background:var(--forest); color:var(--white); border-radius:9pt; padding:0.04in 0.1in; line-height:1.35; }
.links { list-style:none; display:flex; flex-wrap:wrap; gap:0.05in; }
.links a { display:inline-block; font:700 7.5pt "Spartan",sans-serif; text-transform:lowercase; border:1pt solid var(--forest); color:var(--forest); border-radius:99px; padding:0.025in 0.09in; }
.req { margin-top:0.06in; color:var(--muted); font-size:.92em; }
.laurels { list-style:none; display:flex; flex-wrap:wrap; gap:0.06in 0.18in; margin:0 0 0.16in; color:var(--forest); }
.laurels li { display:grid; grid-template-columns:0.13in auto 0.13in; align-items:center; gap:0.03in; }
.laurels svg { width:0.13in; height:0.36in; display:block; color:var(--forest); }
.laurels svg.r { transform:scaleX(-1); }
.laurels div { display:grid; justify-items:center; text-align:center; line-height:1.1; max-width:1.7in; }
.laurels small { font:700 5.4pt "Spartan",sans-serif; letter-spacing:.1em; text-transform:lowercase; color:var(--forest); }
.laurels b { font:700 7.6pt "Spartan",sans-serif; text-transform:lowercase; margin-top:1px; color:var(--black); }
.laurels span { font:700 6.4pt "Spartan",sans-serif; color:var(--muted); }
/* On a full page the awards shrink to one small line each side by side, without the branches */
.tight .laurels { gap:0.03in 0.14in; margin-bottom:0.1in; }
.tight .laurels li { grid-template-columns:auto; }
.tight .laurels svg { display:none; }
.tight .laurels div { display:block; max-width:none; text-align:left; font-size:6.4pt; line-height:1.3; }
.tight .laurels small, .tight .laurels b, .tight .laurels span { font-size:6.4pt; letter-spacing:0; margin:0 0.03in 0 0; }
.news { list-style:none; margin-bottom:0.02in; }
.news li { display:grid; grid-template-columns:0.62in 1fr; gap:0.08in; margin-bottom:0.05in; }
.news time { font:700 6.8pt "Spartan",sans-serif; text-transform:lowercase; letter-spacing:.08em; color:var(--forest); padding-top:.2em; }
.news a { font:700 0.86em "Spartan",sans-serif; color:var(--forest); text-decoration:underline; }
</style></head><body>
${sheets.join("\n").replace(/<section class="sheet light grid-page">/g, () => `<section class="sheet light grid-page" id="p${++gi}">`)}
</body></html>`;

(async () => {
  const out = path.join(REPO, ".print.html");
  fs.writeFileSync(out, html);
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const page = await b.newPage();
    await page.goto("file://" + out, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    // Downsample embedded photos to print-appropriate dimensions so the PDF stays email-friendly.
    await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll("img")].filter(i => !i.src.endsWith(".svg") && i.naturalWidth);
      for (const im of imgs) {
        const max = im.closest(".hero") ? 1200 : im.closest(".mosaic") ? 420 : 680;
        const scale = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        if (scale >= 0.98) continue;
        const c = document.createElement("canvas");
        c.width = Math.round(im.naturalWidth * scale);
        c.height = Math.round(im.naturalHeight * scale);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        im.src = c.toDataURL("image/jpeg", 0.8);
      }
    });
    // Fit each project page: drop stills, shrink the awards, then step the type size down and trim the photo, until nothing overflows the folio line.
    const report = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll(".sheet").forEach(s => {
        const fit = s.querySelector(".fit"); if (!fit) return;
        const limit = () => s.getBoundingClientRect().bottom - 0.62 * 96;
        const over = () => [...fit.querySelectorAll(".main, .side, .prose")].some(el => el.getBoundingClientRect().bottom > limit());
        let fs = 9.4, dropped = false;
        while (over()) {
          const st = fit.querySelector(".stills");
          if (st && !dropped) { st.remove(); dropped = true; continue; }
          if (s.querySelector(".laurels") && !s.classList.contains("tight")) { s.classList.add("tight"); continue; }
          if (fs <= 7.6) {   // last: a little off the photo, down to 2.4in
            const hero = s.querySelector(".hero"), h = hero ? hero.getBoundingClientRect().height : 0;
            if (h <= 2.41 * 96) break;
            hero.style.height = h - 0.05 * 96 + "px"; continue;
          }
          fs -= 0.2; s.style.setProperty("--fs", fs + "pt");
          if (fit.classList.contains("prose")) fit.style.fontSize = (fs + 0.6) + "pt";
        }
        out.push({ id: s.id, fs: +fs.toFixed(1), dropped, overflow: over() });
      });
      return out.filter(r => r.dropped || r.fs < 9.4 || r.overflow);
    });
    console.log(JSON.stringify(report));
    const overflowing = report.filter(r => r.overflow);
    if (overflowing.length) console.warn("PDF overflow warning:", overflowing.map(r => r.id).join(", "));
    await page.pdf({ path: path.join(ROOT, YR.PDF), width: "8.5in", height: "11in", printBackground: true, preferCSSPageSize: true });
    console.log("pages:", pageNo, "size:", (fs.statSync(path.join(ROOT, YR.PDF)).size / 1e6).toFixed(2), "MB");
  } finally {
    await b.close();
    fs.rmSync(out, { force: true });
  }
})();
