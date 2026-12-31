// Smoke test for the site. Visits every page and project, and reports
// console errors, failed requests, images that don't load, sideways scrolling on phones,
// and whether the PDF is reachable.
// Run against a local copy:  npm run check            (NFH_YEAR=2026 npm run check for another year)
// Run against the live site: npm run check -- https://list.nonfictionhotlist.com
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const Y = require("./year");

const SITE_DIR = path.resolve(__dirname, "..", "site");
const TYPES = { ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".pdf": "application/pdf", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(SITE_DIR, p);
      if (!f.startsWith(SITE_DIR) || !fs.existsSync(f)) { res.writeHead(404); return res.end("not found"); }
      res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    }).listen(0, () => resolve(srv));
  });
}

(async () => {
  let base = process.argv[2], srv;
  if (!base) { srv = await serve(); base = `http://localhost:${srv.address().port}`; }
  base = base.replace(/\/$/, "") + "/" + Y.ORD;
  const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    ...(process.env.CHECK_OFFLINE ? { args: ["--no-proxy-server"] } : {}) });
  const problems = [];
  const note = (where, msg) => problems.push(`${where}: ${msg}`);
  let slugs = [];

  for (const [label, viewport] of [["desktop", { width: 1360, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport, acceptDownloads: true });
    // CHECK_OFFLINE=1 blocks every outside request (fonts and the like), for machines without internet.
    // Registered first so the GoatCounter stub below still applies.
    if (process.env.CHECK_OFFLINE && !process.argv[2]) await page.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    // Visit counting is stubbed: nothing reaches GoatCounter, and the calls are recorded so they can be checked.
    await page.route("**/gc.zgo.at/**", r => r.fulfill({ contentType: "text/javascript",
      body: "window.goatcounter = { count: function (o) { (window.__gc = window.__gc || []).push(o); } };" }));
    // Google Analytics is stubbed too: the test never sends hits to Google (its hits are cut off as the
    // page moves on, which used to fail the run).
    await page.route(/googletagmanager\.com|google-analytics\.com/, r => r.fulfill({ contentType: "text/javascript", body: "" }));
    // Failed loads are reported with their URL by the request handlers below, so skip the generic console line.
    page.on("console", m => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) note(label, "console error: " + m.text()); });
    page.on("pageerror", e => note(label, "script error: " + e.message));
    page.on("requestfailed", r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) note(label, "request failed: " + r.url()); });
    page.on("response", r => { if (r.status() >= 400) note(label, `HTTP ${r.status()}: ${r.url()}`); });

    await page.goto(base + "/", { waitUntil: "networkidle" });
    slugs = await page.evaluate(() => PROJECTS.map(p => p.slug));
    const pages = await page.evaluate(() => SEQ);
    const routes = [...pages, ...slugs.flatMap(s => [s, s + ".help", s + ".links"])];

    for (const r of routes) {
      await page.evaluate(h => { location.hash = h; }, r);
      await page.waitForTimeout(120);
      // Wait for images to settle, but never more than 4 seconds (a lazy image off screen may never start).
      await page.evaluate(() => Promise.race([new Promise(r => setTimeout(r, 4000)),
        Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(res => { i.addEventListener("load", res); i.addEventListener("error", res); })))]));
      const res = await page.evaluate(() => ({
        broken: [...document.images].filter(i => i.getAttribute("src") && i.complete && i.naturalWidth === 0).map(i => i.getAttribute("src")),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        empty: !document.querySelector("#app").textContent.trim(),
      }));
      res.broken.forEach(b => note(`${label} #${r}`, "image did not load: " + b));
      if (res.overflow) note(`${label} #${r}`, "page scrolls sideways");
      if (res.empty) note(`${label} #${r}`, "page rendered empty");
    }
    const pdfVisible = await page.evaluate(() => { location.hash = "cover"; return new Promise(r => setTimeout(() => r(!document.getElementById("pdfBtn").hidden), 150)); });
    if (!pdfVisible) note(label, "Download PDF button is hidden");
    else { await page.click("#pdfBtn"); await page.waitForTimeout(200); }
    const counted = await page.evaluate(() => (window.__gc || []).map(o => o.path + (o.event ? " (event)" : "")));
    if (Y.isDraft) {
      if (counted.length) note(label, "visit counting: a draft year should count nothing");
    } else {
      const wants = [Y.trackPath("/"), Y.trackPath("/about"), `${Y.pdfEvent} (event)`];
      if (slugs.length) wants.push(Y.trackPath("/" + slugs[0]));
      for (const want of wants) if (!counted.includes(want)) note(label, `visit counting: "${want}" was not counted`);
      if (slugs.length && counted.filter(c => c === Y.trackPath("/" + slugs[0])).length > 1) note(label, "visit counting: a project counted more than once for one visit (tabs should not count)");
    }
    console.log(`${label}: checked ${routes.length} views`);
    await page.close();
  }

  // Team dashboard (unlisted). Built by npm run dashboard; skipped if it hasn't been built.
  for (const [label, viewport] of [["dashboard desktop", { width: 1360, height: 900 }], ["dashboard phone", { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport });
    if (process.env.CHECK_OFFLINE && !process.argv[2]) await page.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    page.on("console", m => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) note(label, "console error: " + m.text()); });
    page.on("pageerror", e => note(label, "script error: " + e.message));
    page.on("requestfailed", r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) note(label, "request failed: " + r.url()); });
    page.on("response", r => { if (r.status() >= 400) note(label, `HTTP ${r.status()}: ${r.url()}`); });
    // A locked dashboard opens with the saved password, as it does for the team.
    if (process.env.DASHBOARD_PASSWORD) await page.addInitScript(p => { try { localStorage.setItem("nfhDashPass", p); } catch (e) {} }, process.env.DASHBOARD_PASSWORD);
    const res = await page.goto(base + "/dashboard/", { waitUntil: "domcontentloaded" });
    if (!res || res.status() === 404) { await page.close(); if (label.endsWith("desktop")) console.log("dashboard: not built, skipped"); break; }
    await page.waitForSelector("#projects", { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(300);
    const d = await page.evaluate(() => ({
      rows: document.querySelectorAll("#projects .row:not(.head)").length,
      sheets: [...document.querySelectorAll("#projects a.act.primary")].filter(a => a.href.includes("docs.google.com/spreadsheets")).length,
      noindex: !!document.querySelector('meta[name=robots][content*=noindex]'),
      overflow: document.documentElement.scrollWidth > innerWidth + 1
    }));
    if (!d.rows && slugs.length) note(label, "no project rows");
    // Copysheet links come from drive.json, which exists once the year's kit is connected.
    if (fs.existsSync(Y.file("drive.json")) && d.sheets !== d.rows) note(label, `${d.rows - d.sheets} projects missing a Copysheet link`);
    if (!d.noindex) note(label, "missing noindex");
    if (d.overflow) note(label, "page scrolls sideways");
    console.log(`${label}: ${d.rows} projects`);
    await page.close();
  }

  const pdfName = Y.PDF;
  const ctx = await browser.newContext();
  const pdf = await ctx.request.get(base + "/" + pdfName);
  const type = pdf.headers()["content-type"] || "";
  if (!pdf.ok() || !type.includes("pdf")) note("pdf", `GET ${pdfName} returned ${pdf.status()} ${type}`);
  else console.log(`pdf: ${(Number(pdf.headers()["content-length"] || (await pdf.body()).length) / 1e6).toFixed(1)} MB`);

  const og = await ctx.request.get(base + "/og.jpg");
  const ogType = og.headers()["content-type"] || "";
  if (!og.ok() || !ogType.includes("image/jpeg")) note("og", `GET og.jpg returned ${og.status()} ${ogType}`);

  await browser.close();
  if (srv) srv.close();
  if (problems.length) { console.log(`\n${problems.length} problem(s):`); [...new Set(problems)].forEach(p => console.log(" - " + p)); process.exit(1); }
  console.log(`\n${Y.Y}: all clear`);
})();
