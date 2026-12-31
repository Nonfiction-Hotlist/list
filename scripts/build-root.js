// Writes the files at the top of the website, outside any year:
// Each list lives at its edition's address (/2nd/, built by build-site.js into site/<ordinal>/).
//   site/index.html   sends visitors to the latest live list (keeping any #page in the link)
//   site/404.html     sends an unknown address to its list, or to the latest list; /2026/anything goes to /2nd/anything
//   site/<year>/      the old year addresses forward to the edition's (/2026/ to /2nd/, also /edit/ and /dashboard/), keeping any #page
//   site/dashboard/   sends the team to the dashboard for the list they viewed last, or the latest list
//   site/CNAME        the custom domain, from years.json
//   site/favicon.svg  the nfh. icon (and site/favicon.ico, its 32px PNG)
//   site/brand/v1/    the brand kit (styles, fonts, logos, menu script), copied from src/brand/ (scripts/fetch-brand.js)
// Run: npm run root
const fs = require("fs");
const path = require("path");
const Y = require("./year");

const SITE = path.join(Y.REPO, "site");
const latest = Y.config.latest;
const years = Object.keys(Y.config.years);
const live = years.filter(y => Y.config.years[y].status === "live");
const ord = y => Y.config.years[y].ordinal || y;

const shell = (title, script, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script>${script}</script>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#2e4a3b;color:#ebe6d7;font:16px Georgia,serif;text-align:center}a{color:inherit}p{margin:.4em}</style>
</head>
<body><div>${body}</div></body>
</html>
`;
const list = live.slice().reverse().map(y => `<p><a href="/${ord(y)}/">The ${ord(y)} Nonfiction Hotlist</a></p>`).join("");

fs.writeFileSync(path.join(SITE, "index.html"), shell("nonfiction hotlist.",
  `location.replace("/${ord(latest)}/" + location.search + location.hash);`,
  list).replace("<title>", `<meta http-equiv="refresh" content="0; url=/${ord(latest)}/">\n<title>`));

fs.writeFileSync(path.join(SITE, "404.html"), shell("nonfiction hotlist.",
  `var O = ${JSON.stringify(Object.fromEntries(years.map(y => [y, ord(y)])))}; var p = location.pathname.match(/\\/hotlist-(\\d{4})\\.pdf$/), m = location.pathname.match(/^\\/(${years.concat(years.map(ord)).join("|")})(\\/.*)?$/); location.replace(p && O[p[1]] ? "/" + O[p[1]] + "/the-" + O[p[1]] + "-nonfiction-hotlist.pdf" + location.search : m ? "/" + (O[m[1]] || m[1]) + (O[m[1]] && m[2] ? m[2] : "/") + location.search + location.hash : "/${ord(latest)}/" + location.search);`,
  `<p>Page not found.</p>${list}`));

// Old year addresses: /2026/, /2026/edit/ and /2026/dashboard/ forward to /2nd/..., keeping any query and #page.
// Other old links (a PDF, an image) reach 404.html, which forwards them the same way.
for (const y of years) {
  const o = ord(y);
  if (o === y) continue;
  for (const sub of ["", "edit/", "dashboard/"]) {
    fs.rmSync(path.join(SITE, y, sub, "index.html"), { force: true });
    fs.mkdirSync(path.join(SITE, y, sub), { recursive: true });
    fs.writeFileSync(path.join(SITE, y, sub, "index.html"), shell(`The ${o} Nonfiction Hotlist`,
      `location.replace("/${o}/${sub}" + location.search + location.hash);`,
      `<p><a href="/${o}/${sub}">The ${o} Nonfiction Hotlist</a></p>`).replace("<title>", `<meta name="robots" content="noindex">\n<meta http-equiv="refresh" content="0; url=/${o}/${sub}">\n<link rel="canonical" href="https://${Y.config.domain}/${o}/${sub}">\n<title>`));
  }
}

const KIT = path.join(Y.REPO, "src", "brand", "v1");
if (fs.existsSync(KIT)) {
  fs.rmSync(path.join(SITE, "brand"), { recursive: true, force: true }); fs.cpSync(KIT, path.join(SITE, "brand", "v1"), { recursive: true });
  if (fs.existsSync(path.join(KIT, "favicon-32.png"))) fs.copyFileSync(path.join(KIT, "favicon-32.png"), path.join(SITE, "favicon.ico"));
}

fs.mkdirSync(path.join(SITE, "dashboard"), { recursive: true });
fs.writeFileSync(path.join(SITE, "dashboard", "index.html"), shell("Team dashboard",
  `var O = ${JSON.stringify(Object.fromEntries(years.map(y => [y, ord(y)])))}; var y; try { y = localStorage.getItem("nfhDashYear"); } catch (e) {} if (!O[y]) y = "${latest}"; location.replace("/" + O[y] + "/dashboard/");`,
  years.slice().reverse().map(y => `<p><a href="/${ord(y)}/dashboard/">${ord(y)} hotlist team dashboard</a></p>`).join("")).replace("<title>", '<meta name="robots" content="noindex">\n<title>'));

fs.writeFileSync(path.join(SITE, "CNAME"), Y.config.domain + "\n");
fs.writeFileSync(path.join(SITE, "favicon.svg"), fs.readFileSync(path.join(Y.REPO, "src", "favicon.svg"), "utf8").replace("__YY__", latest.slice(-2)));
console.log(`site root written: ${Y.config.domain} -> /${ord(latest)}/ (live: ${live.join(", ")})`);
