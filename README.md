<div align="center">

# 🩺 PYQ Tracker

**Know which topics NEET PG and INI-CET will ask again, and which ones you keep getting wrong.**

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)
![Google Sheets](https://img.shields.io/badge/Data-Google%20Sheets-34A853?logo=googlesheets&logoColor=white)
![Vanilla JS](https://img.shields.io/badge/Frontend-Vanilla%20JS-F7DF1E?logo=javascript&logoColor=black)
![No build step](https://img.shields.io/badge/Build-none-blue)
![PWA](https://img.shields.io/badge/Installable-PWA-5A0FC8)

[🚀 Quick start](#-quick-start) · [✨ Features](#-features) · [🧠 How scoring works](#-how-scoring-works) · [📋 Template](#-template-sheet) · [📚 Docs](#-documentation) · [❓ FAQ](#-faq)

</div>

---

## 💡 What is this?

A **mobile-first web app** on top of **your own Google Sheet**.

- 📝 Log a question in about **10 taps**.
- 🚦 Every topic gets a colour: 🔴 Red, 🟡 Yellow, 🟢 Green, based on how often it repeats and how weak you are in it.
- 🎯 See it **per exam**: all exams, INI-CET only, or NEET only.
- 🧪 Optional **GT (mock test) tracker** to find the marks you can win back.
- 🔒 Your data stays in **your sheet**. If the app is down, the sheet still works by hand.

> 🧑‍⚕️ Built for one student, shared with a few friends. Each person logs in to their own profile and their own sheet.

---

## 🏗️ How it works

```mermaid
flowchart LR
    A[📱 Phone or laptop<br/>installable PWA] -->|login: profile + password| B[☁️ Cloudflare Worker<br/>src/index.js + index.html]
    B -->|read / write| C[(📗 Google Sheet<br/>one per profile)]
    B -->|profiles, password hashes,<br/>admin and GT flags| D[(🗂️ Cloudflare KV)]
    C -->|formulas score every topic| C
```

| Part | What it is |
|---|---|
| 🖥️ **Frontend** | One vanilla-JS page (`src/index.html`). No framework, no build step |
| ⚙️ **Backend** | One Cloudflare Worker (`src/index.js`): serves the page and a small JSON API |
| 📗 **Data** | A Google Sheet per profile, reached with a Google service account |
| 🔑 **Logins** | Cloudflare KV key `profiles`: `{name, sheetId, passHash, admin?, gt?}` |
| 🧮 **Scoring** | Done by **formulas in the sheet**, so changing a weight re-scores everything instantly |

---

## ✨ Features

<details open>
<summary><b>📝 Add</b>: log a question fast</summary>

- Subject, topic and section pickers that follow each other
- **Where did your thinking break?** Recognition, Vocabulary, Missing stem data, Recall Error, Error Judgement
- **Attempted in:** Practice / Test / GT (where you met the question)
- **Asked in exam:** Not a PYQ, INI-CET, NEET (and any exam you add)
- 📅 **Reference picker:** year dropdown, May/Nov session for INI-CET, year only for NEET PG, plus a live typing box
- 🪄 **Spelling guard:** a topic typed with different capitals is snapped to the existing spelling, so you never get duplicate rows

</details>

<details>
<summary><b>🔎 Review</b>: three ways to look at your topics</summary>

| View | What you get |
|---|---|
| 🗂️ **Topics** | Every topic as a card with colour, repeats by exam, weakness, risk. Filter, search, sort by Risk / Repeats / Weightage / Mistakes / A-Z |
| 🌳 **Subjects** | Drill down Subject → Section → Topic. Sections and subjects get their own colours |
| 📊 **Sheet** | A Google-Sheets-like list for phones and tablets: collapsible groups, sticky header, tap a column to sort |

- 🎯 **Exam tabs** (All / INI-CET / NEET): a topic is re-scored for that exam only, so the other exam's repeats are not counted
- 🎨 **Manual colour switcher** for any topic, section or subject (Red / Yellow / Green / Auto)
- ☑️ **Select mode:** change many topics at once

</details>

<details>
<summary><b>📒 Log, 📈 Stats</b></summary>

- Edit or delete any entry, bulk-delete in select mode
- Last 14 days, weakest topics, by-subject breakdown

</details>

<details>
<summary><b>⚙️ Settings</b></summary>

- ⚖️ **Weights and cut-offs:** how heavy GT / Test / Practice mistakes are, what turns a topic Yellow or Red
- 🏷️ **Exams and weightage:** add AIIMS or any exam and give it a weight
- 💾 **Backup checkpoint:** locks in today's version of your sheet forever
- 📤 **Export / import CSV**
- 😌 **Log mode / Unlog mode:** Log mode adds a PYQ topic picker (exam and year fill in for you). Unlog mode is data only: most repeated PYQ topics, filters by exam, year and last 3 years, and manual Red / Yellow / Green (ENT, Microbiology and Anatomy, for INI-CET and NEET PG, so far)
- 🎨 **12 colour themes:** Auto, Clean light, Sepia, Ocean, Mint, Rose, Lavender, Dark, Midnight blue, Forest, Sunset, AMOLED black
- 👤 Profile name and your own password

</details>

<details>
<summary><b>🧪 GT Tracker</b>: mock-test analysis (optional, per user)</summary>

- ⚡ **Fast entry:** one question at a time with big buttons, auto-saves every tap, laptop shortcuts
- 🧰 **Bulk mode:** tap only the wrong, guessed and skipped questions; the rest become Correct + Sure
- 🏷️ **Tags:** C-Sure, C-Guess, W-Notes, W-Silly, W-5050, W-Gap, W-Never, S-Could, S-Couldn't
- 📊 **Results:** marks, **recoverable marks**, projected score, Sure-accuracy, Guess-yield (with the NEET +4 / −1 rule: guessing pays off at 20% or better)
- 📉 **Trend** across tests, 🛠️ **Fix list** of what to revise, 📦 CSV and JSON export, restore

See [docs/GT-TRACKER.md](docs/GT-TRACKER.md).

</details>

<details>
<summary><b>👑 Admin and users</b></summary>

- Only the **admin** can reset other people's passwords and switch GT on or off per user
- Everyone else can change only **their own** password
- New profiles need the **setup key**

See [docs/USERS-AND-ADMIN.md](docs/USERS-AND-ADMIN.md).

</details>

<details>
<summary><b>⚡ Speed and safety</b></summary>

- Cached in the browser, shows instantly, refreshes in the background
- Every sheet has full Google version history, plus one-tap forever checkpoints
- 🗃️ `node scripts/backup.mjs` saves every sheet, the profile list and the code

</details>

---

## 🧠 How scoring works

```mermaid
flowchart TD
    M[❌ Each wrong answer] -->|× attempt weight GT / Test / Practice<br/>× node weight| W[Mistake weight]
    R[✅ Right answers] -->|lower it| K
    W --> K[Weakness 0 to 100%]
    E[📅 Each repeat in INI-CET / NEET] -->|× exam weight| X[Exam weight]
    K --> S[🎲 Risk = Weakness × Exam weight]
    X --> S
    S --> C{Colour}
    C -->|below yellow cut-off| G[🟢 Green]
    C -->|from yellow cut-off| Y[🟡 Yellow]
    C -->|from red cut-off| RD[🔴 Red]
```

- 🔁 A topic counts **one repeat per distinct (exam, reference)**. Re-attempting the same paper is not a new repeat.
- 🧩 A **section** turns Yellow/Red when enough of its topics are Red. A **subject** turns Yellow/Red when enough of its sections are weak.
- 🛠️ All numbers are editable in **Settings**. Details: [docs/SETTINGS.md](docs/SETTINGS.md).

---

## 📋 Template sheet

Every user needs their own Google Sheet made from the template: Log, Tracker, Priority, Guide, Lists, Exams, Sections and Weak flags tabs, with all formulas and dropdowns, and 7 sample rows you can delete.

| | |
|---|---|
| 🖱️ **One click** | [Make a copy of the template](https://docs.google.com/spreadsheets/d/1f09R-58dLtDtxWES6AgAVEzPYNpXU7DRSCiGrNw0JH8/copy) |
| 📦 **From this repo** | [`template/Template.xlsx`](template/Template.xlsx): upload to Drive, then **File → Save as Google Sheets** |

After copying, share the sheet with the service account as **Editor**, then paste its link when creating a profile. Running your own copy of the app? Change `TEMPLATE_ID` in `src/index.html`. See [docs/SETUP.md](docs/SETUP.md).

---

## 🚀 Quick start

You need **Node.js**, a **Cloudflare** account and a **Google** account. About 20 minutes.

<details open>
<summary><b>Show the steps</b></summary>

1. 🔧 **Google:** create a service account, enable the Sheets and Drive APIs, download its JSON key.
2. 📗 **Sheet:** copy the template, share it with the service account as **Editor**.
3. ☁️ **Cloudflare:**

```bash
npm install -g wrangler
wrangler login
wrangler kv namespace create PROFILES
cp wrangler.toml.example wrangler.toml     # paste your KV namespace id into it
```

4. 🔐 **Secrets** (each command asks you to paste the value):

```bash
wrangler secret put GOOGLE_CLIENT_EMAIL     # client_email from the key file
wrangler secret put GOOGLE_PRIVATE_KEY      # private_key from the key file
wrangler secret put APP_PASSWORD            # your setup key, keep it in a password manager
```

5. 🚢 **Deploy:**

```bash
wrangler deploy
```

6. 📱 Open the URL, tap **+ Set up a new profile**, paste your sheet link, choose a password. On a phone: Share → **Add to Home Screen**.
7. 👑 Make yourself admin by adding `"admin": true` to your profile in KV. Steps: [docs/SETUP.md](docs/SETUP.md#6-create-the-first-profile-and-make-yourself-admin).

</details>

---

## 📚 Documentation

| 📖 Doc | What is in it |
|---|---|
| 🚀 [docs/SETUP.md](docs/SETUP.md) | Deploy from zero: Google, Cloudflare, secrets, first profile |
| 🧭 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Who decides what: the app vs the sheet, GT storage, checkpoints |
| ✨ [docs/FEATURES.md](docs/FEATURES.md) | Every screen and feature, how to use it |
| ⚙️ [docs/SETTINGS.md](docs/SETTINGS.md) | Every setting: weights, cut-offs, exams, secrets, config |
| 📗 [docs/SHEETS.md](docs/SHEETS.md) | Every tab and column, and the rules that keep a sheet healthy |
| 🧪 [docs/GT-TRACKER.md](docs/GT-TRACKER.md) | Mock-test tracker: tags, metrics, screens, backups |
| 👑 [docs/USERS-AND-ADMIN.md](docs/USERS-AND-ADMIN.md) | Profiles, passwords, admin powers, GT switch |
| 🔌 [docs/API.md](docs/API.md) | Every API route |
| 🛠️ [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Code layout, tests, scripts, rules when changing things |
| 🛟 [RESTORE.md](RESTORE.md) | Backups and how to restore everything |
| 🤖 [CLAUDE.md](CLAUDE.md) | Guide for AI coding agents working on this repo |

---

## 🗺️ Repository layout

```
📁 src/
   ├─ index.js            Worker: API, Google auth, profiles, admin, GT endpoints
   ├─ index.html          The whole app (HTML, CSS, JS)
   └─ gt-core.js          GT rules and metrics (pure functions, shared with tests)
📁 test/gt-core.test.mjs  Tests for the GT metrics
📁 scripts/
   ├─ backup.mjs          Backup of every sheet + profiles + code
   └─ gt-seed.mjs         Demo data for the GT tracker
📁 template/Template.xlsx Blank sheet to copy for a new user
📁 docs/                  Documentation
📄 wrangler.toml.example  Worker config to copy
```

---

## 🛟 Backups

```bash
node scripts/backup.mjs
```

Saves every sheet (`.xlsx` + `.json`), the GT data in its own restorable file, the profile list and a copy of the code into `backups/<date>/`. Full restore steps: [RESTORE.md](RESTORE.md).

---

## 🧪 Tests

```bash
node --test test/gt-core.test.mjs
```

---

## 🔐 Never commit

The `.gitignore` already covers these. Check before you push:

- 🗝️ the Google **service-account key file** (`sheets-*.json`): it gives access to every sheet
- 🗃️ `backups/`: real study data and password hashes
- 📄 `wrangler.toml` (your KV id), `.wrangler/`, `.dev.vars`
- 🔑 any value of `APP_PASSWORD` (the setup key)

---

## ❓ FAQ

<details>
<summary><b>Is my data safe?</b></summary>

It lives in your own Google Sheet, with Google's version history. The app only stores your profile name, a password hash and two flags in Cloudflare KV. Passwords are SHA-256 hashes without salt, so use one you do not reuse elsewhere.

</details>

<details>
<summary><b>Does it work offline?</b></summary>

No. The app needs the network to read and write the sheet. The sheet itself keeps working by hand.

</details>

<details>
<summary><b>I forgot my password.</b></summary>

Ask the admin: **Settings → Admin: users → Reset password**. If the admin forgot theirs, see [docs/USERS-AND-ADMIN.md](docs/USERS-AND-ADMIN.md#if-the-admin-forgets-their-own-password).

</details>

<details>
<summary><b>Can I add AIIMS or another exam?</b></summary>

Yes. **Settings → Exams and weightage**. It then appears in the Add form and the Review tabs.

</details>

<details>
<summary><b>Where is my GT data stored?</b></summary>

In two tabs of your own sheet, **GT Tests** and **GT Questions**, created the first time you open the GT tab. Turning GT off hides the tab; the data stays in your sheet.

</details>

<details>
<summary><b>Can I change how topics are scored?</b></summary>

Yes. Every weight and cut-off is in **Settings** (saved in the sheet's Guide tab). See [docs/SETTINGS.md](docs/SETTINGS.md).

</details>

---

<div align="center">

Made for NEET PG and INI-CET aspirants 💙 &nbsp;·&nbsp; Fork it, copy the template, make it yours.

</div>
