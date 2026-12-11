# PYQ Tracker

A mobile-first web app for tracking previous-year questions (PYQs) and mistakes for **NEET PG** and **INI-CET**. It runs on one Cloudflare Worker and keeps every user's data in that user's **own Google Sheet**, so the data stays yours and the sheet still works by hand if the app is down.

- Log a question in about 10 taps.
- See which topics are most likely to be asked again and which ones you are weakest at (Red / Yellow / Green).
- View it per exam: all exams, INI-CET only, NEET only.
- Optional GT (mock test) tracker, switched on per user by the admin.

## How it works

```
Phone / laptop  ──►  Cloudflare Worker (src/index.js + src/index.html)
                         │  login: profile name + password (hash in Cloudflare KV)
                         ▼
                 Google Sheets API (service account)
                         ▼
                 one Google Sheet per profile
                 (formulas do the scoring; the app reads and writes cells)
```

- **Frontend:** one vanilla-JS single-page app (`src/index.html`), installable as a PWA. No build step.
- **Backend:** one Cloudflare Worker (`src/index.js`). It serves the page and a small JSON API.
- **Data:** each profile has its own Google Sheet. The Worker talks to Sheets with a Google service account.
- **Profiles and logins:** Cloudflare KV, one key `profiles` holding `{name, sheetId, passHash, admin?, gt?}`.
- **Scoring:** done by formulas inside the sheet (Tracker, Weak flags, Priority tabs), not by the app. The app only adds some per-exam re-scoring on screen.

## Template sheet (for you and for others)

Every user needs their own Google Sheet made from the template. It has the Log, Tracker, Priority, Guide, Lists, Exams, Sections and Weak flags tabs, all formulas and dropdowns, and 7 sample Log rows you can delete.

- **One click (Google Sheets):** [Make a copy of the template](https://docs.google.com/spreadsheets/d/1f09R-58dLtDtxWES6AgAVEzPYNpXU7DRSCiGrNw0JH8/copy). The app's "Copy the tracker template" button opens the same link.
- **From this repo:** [`template/Template.xlsx`](template/Template.xlsx). Upload it to Google Drive and choose **File → Save as Google Sheets**.

After copying, share the sheet with the service account as **Editor** and paste its link when creating a profile. If you run your own copy of the app, change `TEMPLATE_ID` in `src/index.html` to your own template. Details: [docs/SETUP.md](docs/SETUP.md).

## Documentation

| Doc | What is in it |
|---|---|
| [docs/SETUP.md](docs/SETUP.md) | Deploy from zero: Google, Cloudflare, secrets, first profile |
| [docs/FEATURES.md](docs/FEATURES.md) | Every screen and feature, how to use it |
| [docs/SETTINGS.md](docs/SETTINGS.md) | Every setting: weights, cut-offs, exams, secrets, config files |
| [docs/SHEETS.md](docs/SHEETS.md) | Every tab and column of the Google Sheet, and the formulas' rules |
| [docs/GT-TRACKER.md](docs/GT-TRACKER.md) | The mock-test (GT) tracker: tags, metrics, screens |
| [docs/USERS-AND-ADMIN.md](docs/USERS-AND-ADMIN.md) | Profiles, passwords, admin powers, GT switch |
| [docs/API.md](docs/API.md) | Every API route |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Code layout, tests, scripts, rules to keep when changing things |
| [RESTORE.md](RESTORE.md) | Backups and how to restore everything |
| [CLAUDE.md](CLAUDE.md) | Guide for AI coding agents working on this repo |

## Quick start

You need Node.js, a Cloudflare account and a Google account. Full steps are in [docs/SETUP.md](docs/SETUP.md).

```bash
npm install -g wrangler
wrangler login
cp wrangler.toml.example wrangler.toml     # then put your own KV namespace id in it
wrangler secret put GOOGLE_CLIENT_EMAIL
wrangler secret put GOOGLE_PRIVATE_KEY
wrangler secret put APP_PASSWORD           # the "setup key": needed to create profiles
wrangler deploy
```

Then open the Worker URL, tap **Set up a new profile**, paste your sheet link, choose a password.

## Repository layout

```
src/index.js            Worker: API, Google auth, profiles, GT endpoints
src/index.html          The whole app (HTML, CSS, JS)
src/gt-core.js          GT rules and metrics (pure functions, shared with tests)
test/gt-core.test.mjs   Tests for the GT metrics
scripts/backup.mjs      Full backup of every sheet + profiles + code
scripts/gt-seed.mjs     Demo data for the GT tracker
template/Template.xlsx  Blank sheet to copy for a new user
docs/                   Documentation
wrangler.toml.example   Worker config to copy
RESTORE.md, CLAUDE.md   Restore guide and AI-agent guide
```

## Never commit

The `.gitignore` already covers these. Check before you push:

- The Google **service-account key file** (`sheets-*.json`). It gives access to every sheet.
- `backups/`: it holds real study data and password hashes.
- `wrangler.toml` (your KV id) and `.wrangler/`.
- Any value of `APP_PASSWORD` (the setup key).

Use a **private** repository if you keep the real sheet IDs and profile names in `CLAUDE.md`.

## Tests

```bash
node --test test/gt-core.test.mjs
```
