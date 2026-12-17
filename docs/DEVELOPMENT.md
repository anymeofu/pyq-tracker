# Development

See [ARCHITECTURE.md](ARCHITECTURE.md) for what the app owns and what the sheet owns.

## Layout

```
src/index.js        ~750 lines. Google auth (service-account JWT), Sheets helpers, profile + admin
                    handlers, Log / Tracker / settings handlers, spelling "canon" logic, GT handlers,
                    and the router at the bottom (export default { fetch }).
src/index.html      ~1500 lines. All markup, CSS and JS in one file. Sections in the script:
                    cache + api(), login, Add form + reference picker, Review (Topics / Subjects /
                    Sheet views, exam views), Log, Stats, Settings, GT Tracker, init.
src/pyq-data.js     Chill mode data: INI PYQ topics tagged with the exams they were asked in.
src/gt-core.js      GT constants, validation, metrics, demo data. No I/O.
test/               node:test tests for gt-core and pyq-data.
scripts/            backup.mjs, gt-seed.mjs
```

The page is imported into the Worker as text (`[[rules]]` in `wrangler.toml`), so one deploy ships both.

## Run and deploy

```bash
npx wrangler dev        # local (needs the secrets, e.g. a .dev.vars file; never commit it)
npx wrangler deploy     # production
```

Before every deploy, syntax-check the page script (a stray character breaks the whole app):

```bash
node --check src/index.js
python3 -c "import re;s=open('src/index.html').read();open('/tmp/page.js','w').write('\n'.join(re.findall(r'<script>(.*?)</script>',s,re.S)))" && node --check /tmp/page.js
node --test test/gt-core.test.mjs
node --test test/pyq-data.test.mjs
```

## Conventions

- Reply text, UI text and docs: plain English, short sentences. No italics in the GT screens.
- Frontend: vanilla JS, no framework, no build step. `$("id")` is `getElementById`. `api(path, body)` sends a POST only when `body` is truthy and clears the cache on writes. GT uses its own `gtApi` so taps do not clear the cache.
- Backend: every handler returns `json(...)`; user errors are 4xx with an `error` message; anything thrown becomes a 500.
- Each tab's ranges are fixed constants. If you change a sheet range, change the constant, the docs and the template together.

## Rules to keep when changing things

1. **Sheet structure is shared.** A structural change goes to every profile sheet and the template, template first, then verified. The service account can only *read* the template unless you share it as Editor.
2. **Formula audit** after any change: Log column L and Tracker D–R must hold the same formula on every row (apart from the row number), and no `#REF! #N/A #VALUE! #ERROR!` in Tracker, Weak flags, Priority.
3. **Snapshot Tracker A2:S2000 before and after** a formula change. Numbers must change only where intended.
4. **Keep `loadCanon` / `canonRow`.** They snap topic / section spelling so `UNIQUE` (case-sensitive) and `COUNTIFS` (not) never disagree.
5. **Test writes must be deleted afterwards** (use `/api/log/delete-bulk` or the GT delete), then re-run the audit.
6. A Sheets `batchUpdate` is atomic. On "service unavailable", check the grid sizes before retrying.
7. KV is eventually consistent. After editing profiles, wait before testing.
8. **GT rules live in `src/gt-core.js` only.** Change them there and update `test/gt-core.test.mjs`.

## Tests

### Reading topics straight from the Marrow app (optional)

`scripts/marrow_schema_scraper.py` reads the Schema lists from an Android phone or tablet over ADB. It needs no screenshots and no AI: topic names and counts are real text in the screen dump.

```bash
brew install scrcpy                      # optional: mirrors the screen; needs adb
brew install --cask android-platform-tools
python3 scripts/marrow_schema_scraper.py --list-subjects
python3 scripts/marrow_schema_scraper.py --subjects Anatomy --exams "INICET 2022"
```

Put the device on USB with debugging on, open Marrow on the Schema screen, keep it awake. Output goes to `data/marrow_raw/<Subject>/<Exam>.json` (git-ignored). It skips combinations already saved. Each result is compared with the question count in the filter panel, so a cut-off list shows up as a count mismatch.

### Adding a subject, or NEET, to the PYQ data

Data lives in `src/pyq-data.js`. Marrow's Schema screen can be filtered by exam and by subject. For one subject, take one screenshot per exam, then:

1. Add a block under `RAW` with the subject name used in your sheet (`SUBJECT_ALIASES` maps Marrow's names, for example Paediatrics to Pediatrics). Each exam is a list of `[topic, Marrow count]`. Copy topic names exactly, and keep one spelling per topic across exams.
2. Add `SECTION_HINTS` for the topics whose section is obvious. Use only sections that exist in the Sections tab. Leave the rest out.
3. Add the expected topic counts per exam to `test/pyq-data.test.mjs` and run `node --test test/pyq-data.test.mjs`.

**NEET** is already in (ENT and Microbiology, NEET PG 2018 to 2026). The tests check that each topic has one spelling across exams, so copy names the same way every time. Each exam is one entry in `PYQ_EXAMS`, for example `{ ref: "NEET PG 2025", year: 2025, exam: "NEET" }`. `exam` must match the exam name in the sheet's Exams tab, and it becomes a filter button in Unlog mode. For a new subject, add `"NEET PG 2025": [...]` and the other exam keys under it in `RAW`. Keep INI-CET first and NEET after it, each oldest first. For a new exam family or year, add the entry to `PYQ_EXAMS` and update the exam-count test (it expects 19 exams today).

`node --test test/gt-core.test.mjs` covers marks, recoverable marks and projection, Sure-accuracy and Guess-yield denominators, empty-test ratios, tag validation, subject breakdown order, fix-list filters, trend order, and the demo data.

There are no automated tests for the Worker routes or the page; check changes by loading the site and exercising the feature, then follow the rules above.

## Backups

`node scripts/backup.mjs` writes `backups/<date>/` (xlsx + json for every sheet, the profile list, a manifest, and a copy of the code). See [../RESTORE.md](../RESTORE.md). The script needs the service-account key file in the project root and `wrangler` logged in.

## Adding a feature checklist

1. Decide where the data lives (a sheet tab with fixed ranges, or KV for account-level things).
2. Add the route in `src/index.js` and list it in [API.md](API.md).
3. Add the UI in `src/index.html`; add the strings and shortcuts to [FEATURES.md](FEATURES.md).
4. If a setting is involved, add it to [SETTINGS.md](SETTINGS.md); if a sheet range, to [SHEETS.md](SHEETS.md).
5. Run the checks above, deploy, test live, make a backup.

## Legacy

`apps-script/Code.gs` is from an earlier Google Apps Script version of the backend and is not used. It is excluded from git by `.gitignore`.
