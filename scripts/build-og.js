// Renders site/<ordinal>/og.jpg (the link preview image) from the edition's cover over localhost so the
// bundled brand kit (/brand/v1/nfh.css and self-hosted fonts) loads cleanly without outside requests.
// Run after npm run build: npm run og
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const Y = require("./year");

const SITE_DIR = path.join(Y.REPO, "site");
const TYPES = { ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2" };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(SITE_DIR, p);
      if (!f.startsWith(SITE_DIR) || !fs.existsSync(f)) { res.writeHead(404); return res.end("not found"); }
      res.writeHead(200, { "content-type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    }).listen(0, () => resolve(srv));
  });
}

(async () => {
  const srv = await serve();
  const base = `http://localhost:${srv.address().port}`;
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.goto(`${base}/${Y.ORD}/#welcome`, { waitUntil: "networkidle" });
    await p.addStyleTag({ content: [
      ".nfh-bar, .bar, .cover-actions, .made, .merits, .begins, .list-foot, .nfh-footer, .nfh-consent { display: none !important; }",
      "html, body { background: #000 !important; overflow: hidden !important; }",
      ".cover { min-height: 630px !important; display: flex !important; align-items: flex-end !important; }",
      ".cover-in { padding-block: 48px 52px !important; gap: 20px !important; width: 100% !important; }",
      ".cover h1 { font-size: 92px !important; }",
      ".cover p.lede { font-size: 21px !important; max-width: 660px !important; }",
      ".cover-year { font-size: 280px !important; top: -24px !important; right: -16px !important; }"
    ].join("\n") });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(Y.OUT, "og.jpg"), type: "jpeg", quality: 84 });
    console.log(`wrote site/${Y.ORD}/og.jpg`);
  } finally {
    await b.close();
    srv.close();
  }
})();
