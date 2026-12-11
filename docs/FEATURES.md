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
