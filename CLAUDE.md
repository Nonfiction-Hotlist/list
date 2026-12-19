# Notes for working in this repo

list.nonfictionhotlist.com, the yearly Nonfiction Hotlist lists. GitHub: Nonfiction-Hotlist/list (remote `org`), served from the `gh-pages` branch. The main website is a separate repo (~/projects/website, Nonfiction-Hotlist/website) with its own CLAUDE.md. OPERATIONS.md covers the Drive kits in more depth. Current status and open items for both sites: the handoff section at the end of ~/projects/website/CLAUDE.md.

## Working with Matthew (creative director)
- Copy: understated and direct. No em dashes. Offer options rather than a single answer, with a recommendation.
- Follow-up questions are welcome, asked with selectable options (the question picker) when there is a real choice to make. Ask before guessing what a vague request means.
- Commit and push only when he says "push" for that change. Never cancel runs or change things outside the repo without asking.
- Show work as local links, not screenshots: http://localhost:8766/ serves this repo's `site/` (e.g. http://localhost:8766/2nd/#love-and-justice). Screenshots and headless checks for your own verification are fine; use the installed Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`), Playwright's own browser isn't installed.
- Run checks, traces and deploy-watching only when asked. Keep turns short; don't loop on fixes. If a change takes more than two tries, stop and say what's going on.
- He pastes tokens and keys himself; don't handle them. Keep the Apps Script Secrets files private.
- Project contacts belong to the filmmakers. Never add a laurel or award a source doesn't confirm; every researched item needs a source.
- Don't get around bot protection on outside sites.

## How the site works
- Editions are named by ordinal, not year (since 2026-12-14): 2025 is "the 1st nonfiction hotlist", 2026 "the 2nd". `ordinal` in years.json drives the cover headline, the outlined mark ("2ND" over "NFH", capitals), titles, PDF and dashboards. Each list is served at its edition's address (list.nonfictionhotlist.com/2nd/, built into `site/<ordinal>/`); /2026/ and /2025/ (and their /edit/, /dashboard/, files) forward there (build-root.js). The year still names everything internal: `years/<year>/`, NFH_YEAR, the Drive kits, visit-count paths.
- One site, one folder per year. `years.json` lists the years (live or draft). Every script works on one year, chosen with `NFH_YEAR=<year>` (default: `latest`); `node scripts/each-year.js <npm script>` runs one for every year.
- Text and images come from each year's Google Drive kit ("NFH <year>" folder in "Nonfiction Hotlist CD", owned by matthew@nonfictionhotlist.com). A Copysheet per project, a Media folder per project (Key, Hero, Poster, Gallery), and a site manifest sheet (Files and Images tabs). `npm run pull` mirrors it into `years/<year>/content/`. Fix text and images in Drive, not in content.json or layout.json, or the next sync overwrites it. Hand edits to `years/` or `site/` don't stick.
- `src/page.html` is the page shared by all years (CSS, markup, scripts). `years/<year>/page.html` and `site/<ordinal>/index.html` are generated; never hand-edit them.
- The kit's Apps Script ("NFH <year> kit") is generated: edit `drive-kit/setup.template.gs`, run `node scripts/content/build-kit.js` (with `NFH_YEAR` for each year), test with `npm run test:kit` per year. Matthew pastes the generated `drive-kit/setup-<year>.gs` into Apps Script himself, as matthew@. Copy it to his clipboard with `pbcopy` when he asks for it.
- Deck order: `#welcome` (the cover, with the dots section on how the list was made), `#about` (the old welcome and why pages combined), then `#page-N`. Old `#cover` and `#why` forward (`RENAMED` in src/page.html). The dates, numbers and opening paragraph come from the year's `process` in years.json, not Drive; a year without one (the 1st) has no dots and uses the Drive cover intro.
- Project addresses (`#slug`) follow the title: a retitle in the Copysheet gives a new address, and old addresses keep forwarding (`moved` in content.json, handled in `route()`). For a custom address, he runs `setAddress` in the kit with `from`/`to` filled in. Right after an address change, the Images tab can still list the old address for up to 10 minutes; pull-drive maps those rows through `moved` so images don't drop.
- Images: heroes keep their own shape down to 21:9; the gallery is a two-column masonry in file-name order (rename Drive files `01 …`, `02 …` to reorder). "Placeholder" posters and gallery images from the kit setup are left off the page. Framing comes from the file name (`Key focus-50-30.jpg`).
- Running order is a sheet in the kit; titles there must match project titles exactly, or the project is added at the end and flagged.
- Kit fields and limits: `scripts/content/spec.js`. After changing it, `npm run kit` and `npm run test:kit` for each year.

## Making a change
1. Edit `src/`, `scripts/` or `drive-kit/`.
2. Build locally to preview: `npm run build` and `NFH_YEAR=2026 npm run build`. Give the localhost link.
3. When he says "push": commit only `src/ scripts/ drive-kit/ .github/` (and years.json, CLAUDE.md, OPERATIONS.md when changed), then discard local build output and push:
   `git checkout -- site years && git clean -fdq site years && git add src scripts drive-kit .github years.json && git commit -m "…" && git pull -q --rebase --autostash org main && git push -q org main`
   The publish workflow builds `years/` and `site/` and commits Drive changes itself; committing local builds causes conflicts.
4. Live is usually 15 to 25 minutes after a push.

## Publishing
- `.github/workflows/publish.yml` runs on push, every 15 minutes (Drive edits), daily (link check) and on demand (`gh workflow run Publish -R Nonfiction-Hotlist/list -f mode=full`).
- GitHub keeps only one waiting run, so a sync can replace a push's run. The workflow handles this: `published.txt` on gh-pages records which code the live site was built from, and any run whose code differs publishes in full. If a change still isn't live after 25 minutes, check `gh run list -R Nonfiction-Hotlist/list -L 5` and whether the live page has the change (`curl -s https://list.nonfictionhotlist.com/2nd/ | grep …`), then start a full publish.
- A run marked failed with only "Skipped Drive edit" warnings still published; the warnings are things to fix in Drive (e.g. a Links row without a link, a Running order title that doesn't match).
- It uses the build machine's Chrome (CHROMIUM_PATH) and has a 45-minute limit. If a run hangs, ask, then `gh run cancel` (or the force-cancel API if that doesn't take).

## Other
- `years/2025/page.html` is also published as a Claude artifact (https://claude.ai/artifact/Dts97zw9KGjPXs9KodiHWD). Keep `src/page.html` free of `<html>`/`<head>`, and keep the Download PDF code working in both places.
- Design: white grounds, black cover with the outlined year, green gradient panels, League Spartan lowercase display, Roboto Serif body, 14px card corners, no shadows or grey panels. The website's brand kit, top bar and footer are copied into src/brand/ by `scripts/fetch-brand.js`; change them in the website repo, not here. No novelty motifs.
- Official contact email: info@nonfictionhotlist.com.
- Team dashboards: `site/<ordinal>/dashboard/` (unlisted, built at publish time, never committed). GoatCounter counts visits on the live site only; draft years and the Claude version must not count.
- Claude's Google connector is Matthew's personal Gmail, which has edit access to the kit folder. The old `matthewsmaglik/nonfictionhotlist` repo is frozen and only forwards nfh2025.rdgnbl.com links here.
