# PYQ Tracker — guide for AI agents

You are maintaining a NEET PG / INI-CET PYQ tracker. **Reply in plain English with short sentences.** Verify claims against real data before stating them. Human restore steps are in `RESTORE.md`; this file has what you need to do the work yourself. Owner-specific values (real sheet ids, KV id, key file name, personal preferences) are in `CLAUDE.local.md`, which is not committed; read it too if it exists.

## Architecture

- **App:** one Cloudflare Worker, `src/index.js` (API + serves `src/index.html`, a vanilla-JS PWA). Deploy: `npx wrangler deploy` from the project root.
- **Data:** each profile has its **own Google Sheet**. The Worker reads/writes it with a Google **service account** (Sheets + Drive APIs enabled). The key file (`sheets-*.json`) sits in the project root, is git-ignored, and must **never be deleted, moved, committed or shared**.
- **Profiles:** Cloudflare KV namespace `PROFILES` (id in `wrangler.toml`), single key `profiles` = JSON array of `{name, sheetId, passHash, admin?, gt?}` (SHA-256 hex). Read: `npx wrangler kv key get profiles --namespace-id <KV_ID> --remote`.
- **Secrets (Worker):** `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY` (both from the key file), `APP_PASSWORD` (= the "setup key"; needed to create profiles; never write its value into files). `SCRIPT_URL`/`SCRIPT_SECRET` are leftovers from an old Apps Script version, unused.
- **Auth from the browser:** headers `x-profile` (profile name) and `x-app-key` (password). `api(path, body)` in index.html sends POST only when `body` is truthy.

## Sheets

Each profile's sheet id is in the KV `profiles` list. The blank **Template** sheet (users copy it) is also in the owner's Google Drive; `template/Template.xlsx` in this repo is a copy. See `CLAUDE.local.md` for the real ids.

The service account is **Editor** on every profile sheet but may only be **reader** on the Template. To edit the Template, use the user's own Google account (e.g. a Sheets MCP connector), not the service account.

All profile sheets and the template must keep an **identical structure** (core tabs). Any structural change must be applied to all three, template first, then verified.

### Tabs and the ranges the app depends on

- **Log** (sheetId 777000001, 5000×12): A Date, B Subject, C Section, D Topic, E Asked in exam, F PYQ reference, G Attempted in (GT/Test/Practice), H Result (Right/Wrong), I Node failed, J My chain of thought, K Telegram link, **L Mistake weight (automatic formula on every row 2–5000)**. The app writes only A:K. Column E has a dropdown `ONE_OF_RANGE =Exams!$A$2:$A$51`.
- **Tracker** (644730994, 2000×19, formulas rows 2–2000): A2 is `UNIQUE(FILTER(Log B,C,D))`; D PYQ repeats, E "Repeats by exam" text (e.g. `INI-CET ×5 · NEET ×2`), F–H GT/Test/Practice mistakes, I Right, J Total, K Weakness %, L Exam weight (sum of repeats × weight from Exams tab), M Risk = K×L, N Colour, O Latest node, P PYQ status, Q link, R note, **S Forced colour (manual, the app writes it)**. Repeat rule: one repeat per distinct (exam, reference); a blank reference counts as its own repeat.
- **Priority** (777000002, 2000×9): one SORT/FILTER formula in A2.
- **Guide** (1629130652, 32×2): text rows 1–13, header row 15, **weights B16:B30** (15 values, A16 label must be "GT mistake weight"): B16 GT, B17 Test, B18 Practice, B19 weakness softness, B20 Yellow cut-off, B21 Red cut-off, B22 right-answer credit, B23–B26 node weights (Recognition, Vocabulary, Missing stem data, other), B27–B28 section Yellow/Red at N red topics, B29–B30 subject Yellow/Red at N weak sections.
- **Lists** (777000003): A1:S1 = 19 subjects; A–S topic lists per subject; U–AM sections per subject (= preloaded Sections ∪ sections used in Log); AO all sections. 38 named ranges point here (dropdowns). Don't move columns.
- **Sections** (777000004): preloaded subject/section pairs only. User-added sections live only in Log rows; Lists merges both.
- **Weak flags** (777000005): A Subject, B Section, C Red topics, D Section status, E Weak sections in subject, F Subject status (ARRAYFORMULAs); D and F take a manual override first. **H:J (rows 2–200) = manual forced colours**: H Subject, I Section (blank = whole subject), J Red/Yellow/Green. The app writes these via `/api/force/group`.
- **Exams** (777000006): A Exam name, B Weight per repeat (default INI-CET 2, NEET 1). Edited from app Settings. An exam used in the Log can't be removed/renamed (API refuses).

### GT Tracker (per-profile feature, switched on by the admin)

A mock-test tracker inside the app (GT tab in the bottom nav). Only profiles with `gt: true` in KV get it. Their data lives in two tabs of **that profile's own sheet**: **GT Tests** (A id, B name, C date, D type, E total, F notes) and **GT Questions** (A test id, B q no, C subject, D topic, E result, F confidence, G tag, H subtag, I note). The Worker creates the tabs on first use, so a sheet without GT turned on does not have them and "identical structure" applies only to the core tabs. Currently only the owner has GT on.

- Gate: `/api/gt/*` returns 404 unless the profile has `gt: true`; `/api/options` returns `gt` and `admin` so the app shows the GT tab.
- Rules and metrics live in `src/gt-core.js` (shared by the Worker, `scripts/gt-seed.mjs` and `test/gt-core.test.mjs`). Run tests: `node --test test/gt-core.test.mjs`. Tag rules: Correct→C-Sure/C-Guess (automatic from confidence), Wrong→W-Notes/W-Silly/W-5050/W-Gap/W-Never, Skipped→S-Could/S-Couldn't; W-Notes needs a subtag.
- Recoverable marks = (W-Notes + W-Silly + W-5050) × 5; marks = 4×correct − wrong.
- API: `GET /api/gt/data`, `POST /api/gt/test`, `/api/gt/test/edit`, `/api/gt/test/delete`, `/api/gt/q`, `/api/gt/restore` (needs `confirm:"replace"`; saves a Drive checkpoint first and refuses if that fails).
- Backups: `scripts/backup.mjs` saves the GT tabs inside each sheet's xlsx/json and also writes `<name>.gt-backup.json` (the app's own restore format) for sheets that have GT. In-app Data tab: CSV, JSON backup/restore, checkpoint button.
- Demo data: `node scripts/gt-seed.mjs` adds 5 tests named "DEMO …"; `--remove` deletes them. Never touch tests that are not named DEMO: they are real data.

### PYQ data, Log mode and Unlog mode

- `src/pyq-data.js` holds INI PYQ topics tagged with the exams they were asked in (ENT so far). The Worker serves it at `GET /api/pyq`. Tests: `node --test test/pyq-data.test.mjs`. See `docs/DEVELOPMENT.md` to add a subject or NEET.
- The mode (`pyq_mode`: log or unlog) and the Add-screen picker (`pyq_picker`) are saved per device in the browser, not in the sheet.
- Unlog mode's manual Red / Yellow / Green marks live in an optional **PYQ Marks** tab of the profile's own sheet (A Subject, B Topic, C Colour, D Updated), created on the first mark. Routes: `GET /api/pyq/marks`, `POST /api/pyq/mark`. Not part of the identical core structure.

### Users and admin

KV `profiles` entries: `{name, sheetId, passHash, admin?, gt?}`. `admin: true` is set by hand in KV (never from the app). Admins get `/api/admin/users` and `/api/admin/user` (reset anyone's password, switch `gt`) and **Settings → Admin: users**. Normal users can only change their own password. The old setup-key password-reset route was removed on purpose. KV is eventually consistent (a change can take about a minute to show). Admin forgot their password: write a new SHA-256 hex into their `passHash` with `wrangler kv key put`.

### Known pitfalls (learned the hard way)

- Hand-clearing Log rows in Google Sheets can erase the column-L formula → those mistakes weigh 0. Check with a formula audit (every row of Log L and Tracker D–R must hold the same formula modulo row number) and refill with a `repeatCell` of the row-2 formula.
- `UNIQUE` is case-sensitive but `COUNTIFS` is not: a topic typed with different case or under a second section would create a duplicate Tracker row with double counts. The Worker's `loadCanon`/`canonRow` snap topics/sections to the existing spelling on save/edit/import — keep that.
- Inside `LAMBDA`/`MAP`, use `COUNTIF(arr,x)`, not `SUM(--(arr=x))` (it isn't array-evaluated there).
- A Sheets `batchUpdate` is atomic; on "service unavailable" check the grid sizes before retrying.
- PYQ references use one spelling: `INICET 2025 Nov`, `NEET PG 2025`, optional ` Q2` suffix (the app's picker writes these).

## Backups and restore

- Make a backup: `node scripts/backup.mjs` → `backups/<date>/` with each sheet as `.xlsx` + `.json` (all tabs, formulas), `kv-profiles.json`, `manifest.json`, and `app-code/`.
- **Restore data in place (preferred):** Drive revisions (File → Version history), or rewrite tab values from the `.json` with `values:batchUpdate` + `USER_ENTERED` (formulas start with `=`). Always snapshot current state first and diff afterwards.
- **Sheet lost:** upload the `.xlsx` to Drive, convert to Google Sheets, share with the service account as Editor, then update that profile's `sheetId` in the KV `profiles` JSON (read → edit → `wrangler kv key put profiles --path file.json`). Verify sheetIds/tab names match the table above (an import may assign new sheetIds; the app uses tab names, not sheetIds, so that's fine).
- **Worker lost:** `npx wrangler deploy`, set the three secrets with `wrangler secret put` (ask the owner for APP_PASSWORD), restore KV from `kv-profiles.json`. GT data comes back with the sheet; `*.gt-backup.json` can also be restored from the app's GT → Data tab. See RESTORE.md.

## Verify after any change

1. Formula audit on every profile sheet and the template (Log L, Tracker D–R uniform) and no `#REF!/#N/A/#VALUE!/#ERROR!` in Tracker, Weak flags, Priority.
2. Snapshot Tracker A2:S2000 before a change and diff after — numbers must only change where intended.
3. `curl` the API as a profile (`/api/options`, `/api/tracker`, `/api/logs`) and load the site; check the browser console for errors.
4. Any test rows you write to a real sheet must be deleted afterwards (`/api/log/delete-bulk`), then re-run the audit.
