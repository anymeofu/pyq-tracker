# Features

The app has five tabs at the bottom (a sixth, **GT**, only for users the admin has switched it on for).

## Login and profiles

- First screen: pick your profile, enter your password.
- **+ Set up a new profile** needs the setup key. See [USERS-AND-ADMIN.md](USERS-AND-ADMIN.md).
- Your login is remembered on the device. **Settings → Switch profile / log out** clears it.

## Add

Log one question.

| Field | Notes |
|---|---|
| Subject | Dropdown of the sheet's subjects |
| Topic | Type to search existing topics, or type a new one. Suggestions follow the subject |
| Section | Fills in by itself for an existing topic |
| Result | Wrong or Right |
| Where did your thinking break? | Node failed: Recognition, Vocabulary, Missing stem data, Recall Error, Error Judgement (for Wrong answers) |
| Attempted in | Practice, Test or GT. This is where you met the question, not an exam |
| Asked in exam | Not a PYQ, or one of your exams (INI-CET, NEET, plus any you add in Settings) |
| PYQ reference | Year dropdown, May / Nov session for INI-CET, year only for NEET PG, optional question number. A live text box shows the result and you can type over it. Examples: `INICET 2025 Nov`, `NEET PG 2025`, `INICET 2025 Nov Q2` |
| My chain of thought | Free note |
| Telegram link | Optional link to a saved message |

Behind the scenes the Worker keeps spelling consistent: a topic typed with different capitals or under another section is **snapped to the first spelling** already in the sheet, and you get a short note. This stops duplicate rows in the Tracker.

### Log mode and Unlog mode

Choose in Settings (saved on this device only).

**Log mode** is the usual app. The Add screen also has a **PYQ topic picker** (switch it off in Settings if you do not want it). Each topic already knows which exams it was asked in, so you do not type the exam or the reference.
- Pick a subject, optionally an exam year or **Last 3 years**, or search by name.
- Tap a topic to fill the form below (subject, topic, section, exam, reference). It uses the **latest** year the topic was asked. Tap a year chip to use that year instead.
- Then choose Right or Wrong and save as usual. The picker only fills the form. It never saves for you.
- If the topic is already in your sheet, your own section is used. Otherwise a suggested section is filled when it is obvious, and you are asked to pick one when it is not.
- References look like `AIIMS 2017` or `INICET 2024`. Marrow gives the year only, so there is no May/Nov. A reference you typed with a session (`INICET 2024 Nov`) counts as a different repeat from `INICET 2024`.

**Unlog mode** has nothing to enter. The Add and Log tabs are hidden and a **PYQ** tab takes their place and opens first. It shows data only, plus manual colours:
- **Filters:** subject, exam (All, INI-CET or NEET), **Last 3 years** (the newest three years in the data, 2024 to 2026 today), a single exam year, and the colour you marked. The ranking, the counts and the by-year bars all follow the filters, so INI-CET plus Last 3 years ranks topics by how many of INICET 2024, 2025 and 2026 asked them.
- **Browse subjects (opens first):** all 19 subjects in one list. Each shows its weightage (every time a topic was asked × the weight you set for that exam in Settings, default INI-CET 2 and NEET 1), its share of all, topics, times asked, topics asked in 2+ exams and your Red/Yellow/Green marks. Sort by weightage, times asked, topics, 2+ exams, Red marked or A to Z. The exam, years and exam-year filters apply. Tap a subject to open its topics.
- **Most repeats:** topics ranked by how many exams they were asked in, with a bar and every exam it appeared in (`AIIMS 17`, `INI 21`, and so on). Show All, 2+ exams or 3+ exams. The ranking follows the filters, so picking NEET ranks by NEET repeats only.
- **By year:** topics per exam as bars. Tap an exam to see its topics, and the other exams each one came back in.
- **Red, Yellow, Green** buttons on every topic. Tap one to mark the topic, tap it again to clear. Marks are saved in a **PYQ Marks** tab in your own sheet (created the first time you mark something), so they are in your backups and checkpoints.
- Counts of Red, Yellow, Green and not-marked topics for the current filter.
- A repeat is one exam where the topic was asked, the same rule the Tracker uses.

Loaded so far: **ENT** for INI-CET (AIIMS 2017 to INICET 2026) and NEET PG (2018 to 2026), 112 topics; **Microbiology** for INI-CET and NEET PG, 220 topics; and **Anatomy** for INI-CET and NEET PG, 225 topics. See [DEVELOPMENT.md](DEVELOPMENT.md) to add a subject or NEET.

## Review

Three views (tabs inside Review):

### Topics
Every topic as a card: colour dot, subject / section, exam chips (e.g. `INI-CET ×5 · NEET ×2`), weakness, risk score.

- **Exam tabs** at the top: All exams, INI-CET, NEET (and any added exam). A topic is re-scored for the chosen exam only: repeats and weight of the other exams are not counted. Section and subject colours are recomputed too.
- **Colour boxes** (Red / Yellow / Green) filter the list.
- **Search**, **subject filter**, **exam filter**.
- **Sort:** Risk, Repeats, Weightage, Mistakes, A-Z.
- Tap a card: details sheet with repeats, exam weight, mistakes, risk, weakness, right answers, latest node, note, Telegram link, and **Force colour** (Red / Yellow / Green / Clear). A forced colour overrides the score.
- **Select mode:** pick many topics and force a colour for all at once.

### Subjects
Drill down: Subjects → Sections → Topics.

- Each subject and section shows counts and colour chips.
- A section turns Yellow / Red when enough of its topics are Red. A subject turns Yellow / Red when enough of its sections are weak (thresholds in Settings).
- **Force a colour** for a whole subject or section with the buttons at the top (Red / Yellow / Green / Auto).
- **Sort:** Weakest first, Repeats, Weightage (sums per subject / section).

### Sheet
A Google-Sheets-like list for phones and tablets: collapsible Subject → Section groups (no repeated subject names), sticky header and first column, tap a column title to sort, tap a row to open it. **Open all / Close all**, search, and a switch between Tracker rows and Log rows.

## Log

Every entry you made, newest first.

- Search and filters.
- Tap an entry to edit it (the picker for references works here too) or delete it.
- **Select mode** for deleting many entries.
- Saves go straight to the sheet's Log tab.

## Stats

- Last 14 days (right vs wrong per day).
- Weakest topics.
- By subject.

## Settings

See [SETTINGS.md](SETTINGS.md) for every setting. In short: colour theme (12 to choose from), mistake weights and colour cut-offs, exams and their weightage, backup checkpoint, CSV export/import, profile name, password, and (admin only) user management.

## GT tab

Mock-test tracker, only for users the admin enabled. See [GT-TRACKER.md](GT-TRACKER.md).

## Speed

The app keeps a short-lived cache in the browser (`localStorage`, keys starting `pyqc:`), shows cached data first and refreshes in the background. Any write clears the cache. Pull **Refresh** (top right) to force a reload.

## Works offline?

No. The app needs the network to read and write the sheet. The sheet itself keeps working by hand.
