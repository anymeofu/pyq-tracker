# Settings

Three places hold settings: the app's **Settings tab**, the **Guide tab** of each sheet, and the **Worker configuration** (secrets and `wrangler.toml`).

## 1. App Settings tab

### Colour theme
12 themes at the top of Settings: Auto (follows the phone), Clean light, Sepia, Ocean, Mint, Rose, Lavender, Dark, Midnight blue, Forest, Sunset, Black (AMOLED). Saved **on this device only** (`localStorage` key `pyq_theme`), not in the sheet. Themes are defined in `window.PYQ_THEMES` in the `<head>` of `src/index.html` (id, name, dark flag, 8 colours: background, card, text, muted, line, accent, accent text, soft). To add one, add a row there.

### Mode
**Log mode** (the usual app) or **Unlog mode** (a PYQ data tab with manual Red, Yellow, Green; Add and Log are hidden). Saved **on this device only** (`localStorage` key `pyq_mode`). Below it, **PYQ topic picker on the Add screen** On or Off (`pyq_picker`), used in Log mode. See [FEATURES.md](FEATURES.md#log-mode-and-unlog-mode).

### Weights and cut-offs
Saved to the sheet's **Guide** tab, cells `B16:B30`. The app refuses to save if `A16` is not the label `GT mistake weight` (this protects against an edited Guide tab).

| Cell | Setting | Start value | Meaning |
|---|---|---|---|
| B16 | GT mistake weight | 1.5 | A mistake made in a GT counts this much |
| B17 | Test mistake weight | 0.5 | A mistake made in a test |
| B18 | Practice mistake weight | 0.3 | A mistake made in practice |
| B19 | Weakness softness | 1.5 | Mistake points at which weakness reaches 50% |
| B20 | Yellow from (risk score) | 1.5 | Topic is Yellow from this risk |
| B21 | Red from (risk score) | 3 | Topic is Red from this risk |
| B22 | Right answer credit | 1 | Each Right answer on a topic adds this much strength against weakness |
| B23 | Recognition node weight | 1 | Multiplies a mistake that failed at recognition |
| B24 | Vocabulary node weight | 0.75 | Vocabulary failure |
| B25 | Missing stem data node weight | 0.5 | Missing stem data failure |
| B26 | Any other node / none | 1 | Recall Error, Error Judgement, or no node chosen |
| B27 | Section Yellow at N red topics | 2 | A section turns Yellow at this many Red topics |
| B28 | Section Red at N red topics | 3 | ...Red at this many |
| B29 | Subject Yellow at N weak sections | 2 | A weak section is a Yellow or Red section |
| B30 | Subject Red at N weak sections | 3 | |

How a topic is scored (the formulas live in the sheet):

- Each wrong answer weighs **attempt-type weight × node weight** (column L of the Log, filled automatically).
- **Weakness** rises with the total mistake weight and falls with Right answers (softness and credit above).
- **Exam weight** = sum over the topic's repeats of that exam's weight (Exams tab).
- **Risk = Weakness × Exam weight.** Colour is Green below Yellow-from, Yellow from it, Red from Red-from.

Changing a weight re-scores everything at once, because it is a formula. Nothing is rewritten.

### Exams and weightage
Saved to the **Exams** tab (`A2:B51`: name, weight per repeat). Defaults: INI-CET 2, NEET 1.

- Add, rename, remove or re-weight exams.
- An exam that is used in the Log cannot be removed or renamed (the app refuses). Change its weight instead.
- A new exam appears in the Add form, the Log filter and the Review tabs.
- "GT", "Test" and "Practice" are **not** exams. They say where you met the question (Attempted in).

### Question sources card
Information only: explains Attempted in vs Asked in exam.

### Backup checkpoint
**Save a backup checkpoint now** marks the sheet's current Google version as *keep forever* (Drive revisions). Use it before big changes. It covers the whole sheet, including the GT tabs. Restore from **File → Version history** in the sheet.

### Export and import
- **Export Log / Export Tracker** download CSV files.
- **Import Log CSV** appends rows (same columns as the export) to the end of the Log. It never overwrites. The Worker checks dates (`YYYY-MM-DD`), exams (must be in your list), and snaps topic and section spelling.

### Profile
- **Profile name:** shown on the login screen. Password and sheet stay the same.
- **Reset password:** change **your own** password.
- **Switch profile / log out.**

### Admin: users (admin only)
Reset another user's password and switch the GT feature on or off for them. See [USERS-AND-ADMIN.md](USERS-AND-ADMIN.md).

## 2. Sheet-level settings

Everything is in the sheet itself, so a user who never opens the app still has working formulas.

- **Guide tab:** text and the weights above.
- **Exams tab:** exams and weights.
- **Lists tab:** dropdown lists. Subjects in `A1:S1` can be customised (the app reads them). Do not move columns.
- **Tracker column S (Forced colour)** and **Weak flags H:J** hold manual colour overrides. See [SHEETS.md](SHEETS.md).

## 3. Worker configuration

### Secrets (set with `wrangler secret put <NAME>`)

| Name | What it is |
|---|---|
| `GOOGLE_CLIENT_EMAIL` | Service account `client_email` |
| `GOOGLE_PRIVATE_KEY` | Service account `private_key` (whole value) |
| `APP_PASSWORD` | The **setup key**. Needed to create profiles. Not stored anywhere else |

Old leftovers `SCRIPT_URL` / `SCRIPT_SECRET` from an Apps Script version are unused.

### wrangler.toml
- `name`: Worker name (also sets the `*.workers.dev` address).
- `main = "src/index.js"`.
- `[[kv_namespaces]]` binding `PROFILES` with your namespace id.
- `[[rules]]` makes `.html` files import as text (the app page is imported into the Worker).

### Profile record (KV key `profiles`)
`{ "name", "sheetId", "passHash", "admin"?: true, "gt"?: true }`

- `passHash`: SHA-256 hex of the password (no salt).
- `admin`: can manage users. Set by hand in KV (see SETUP).
- `gt`: GT tracker enabled. The admin switches it in the app.

### Constants in code
In `src/index.js`: `DEFAULT_SUBJECTS`, `ATTEMPTS`, `RESULTS`, `NODES`, `COLOURS`, ranges (`EXAMS_RANGE`, `WEIGHTS_RANGE_A/B`, `SUBJECTS_RANGE`). In `src/gt-core.js`: GT tags, test types, `MAX_QUESTIONS` (300).

In `src/index.html`: `TEMPLATE_ID` (the sheet new users are told to copy).

### Browser storage
`pyq_profile`, `pyq_key` (login), `pyq_theme`, `pyq_mode`, `pyq_picker`, `pyq_subject` (last subject), `pyq_examView`, `pyq_exploreSort`, `pyq_gopen` (open groups in the Sheet view), and the cache keys `pyqc:<profile>:<name>`.
