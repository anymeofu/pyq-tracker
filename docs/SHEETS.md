# Google Sheet structure

Every profile's sheet must have the same tabs and ranges, because the Worker reads fixed ranges. Use `template/Template.xlsx` to start a new one. The only extra tabs allowed are the optional GT tabs (owner / enabled users only).

The service account must be **Editor** on every profile sheet.

## Log (the only tab you type on)

5000 rows × 12 columns. The app writes columns A–K.

| Col | Header | Notes |
|---|---|---|
| A | Date | `YYYY-MM-DD` |
| B | Subject | Dropdown from Lists |
| C | Section | |
| D | Topic | |
| E | Asked in exam | Dropdown from `Exams!A2:A51`, or blank |
| F | PYQ reference | One spelling: `INICET 2025 Nov`, `NEET PG 2025`, optional ` Q2` |
| G | Attempted in | GT / Test / Practice |
| H | Result | Right / Wrong |
| I | Node failed | Recognition, Vocabulary, Missing stem data, Recall Error, Error Judgement |
| J | My chain of thought | |
| K | Telegram link | |
| L | Mistake weight | **Formula on every row 2–5000. Never type here.** |

## Tracker (formulas, rows 2–2000, 19 columns)

`A2` is `UNIQUE(FILTER(...))` of subject / section / topic from the Log, so every logged topic gets one row. Never type or sort here, except column S.

| Col | Meaning |
|---|---|
| A, B, C | Subject, Section, Topic |
| D | PYQ repeats (total across exams) |
| E | Repeats by exam, text like `INI-CET ×5 · NEET ×2` |
| F, G, H | GT / Test / Practice mistakes |
| I | Right answers |
| J | Total mistakes |
| K | Weakness % |
| L | Exam weight = sum of (repeats × exam weight from the Exams tab) |
| M | Risk score = K × L |
| N | Colour (Green / Yellow / Red, or the forced colour) |
| O | Latest node failed |
| P | PYQ status: `PYQ` if D > 0, else `Non-PYQ` |
| Q | Latest Telegram link |
| R | Latest note |
| S | **Forced colour** (manual; the app writes it; blank = automatic) |

**Repeat rule:** a topic counts one repeat per distinct (exam, reference). Re-attempting the same PYQ is not a new repeat. Exam filled but no reference counts each row as its own repeat. No exam means no repeat.

## Priority
One `SORT(FILTER(...))` in `A2`: the Tracker ranked by risk. Read only.

## Guide
Rows 1–13: how-to text. Row 15: header. **`B16:B30`: the 15 weights** (see [SETTINGS.md](SETTINGS.md)). `A16` must read `GT mistake weight`.

## Exams
`A2:B51`: exam name, weight per repeat. Default INI-CET = 2, NEET = 1.

## Lists
Dropdown sources. `A1:S1` = 19 subjects. Under each subject: its topics (A–S). `U–AM`: its sections (preloaded Sections tab plus sections used in the Log). `AO`: all sections. 38 named ranges point here. **Do not move columns.**

## Sections
Preloaded subject / section pairs. User-added sections live only in Log rows; Lists merges both.

## Weak flags
Colours for sections and subjects (ARRAYFORMULAs):

| Col | Meaning |
|---|---|
| A, B | Subject, Section (unique pairs from the Tracker) |
| C | Red topics in that section |
| D | Section status: manual override if set, else Yellow / Red by Guide B27–B28 |
| E | Weak sections in the subject (Yellow or Red) |
| F | Subject status: manual override if set, else Yellow / Red by Guide B29–B30 |
| H, I, J | **Manual overrides** (rows 2–200): Subject, Section (blank = whole subject), Colour. The app writes these |

## GT Tests / GT Questions (optional)
Only for profiles with GT on. Created by the Worker the first time the GT tab is opened. See [GT-TRACKER.md](GT-TRACKER.md).

## PYQ Marks (optional)

Created by the Worker the first time you mark a PYQ topic in Unlog mode, so a sheet that never does this does not have it. Like the GT tabs, it is not part of the identical core structure.

| Column | Meaning |
|---|---|
| A Subject | Subject of the PYQ topic |
| B Topic | Topic name, exactly as in the PYQ data |
| C Colour | `Red`, `Yellow` or `Green` (a cleared mark is a blank row) |
| D Updated | Date of the last change |

These marks are separate from the Tracker's own colours. They are only for the PYQ tab.

## Rules that keep a sheet healthy

- **Hand-clearing Log rows can erase the column-L formula**, so those mistakes weigh 0. Check that every row of Log L has the same formula (apart from the row number) and refill from row 2 if not.
- `UNIQUE` is case-sensitive but `COUNTIFS` is not. A topic typed with different capitals or under a second section makes a duplicate Tracker row with double counts. The Worker snaps spellings on save, edit and import. Keep that.
- Inside `LAMBDA` / `MAP`, use `COUNTIF(arr, x)`, not `SUM(--(arr = x))`.
- Do not delete rows in Log by hand if you can avoid it; use the app's delete.
- Any structural change must be applied to every profile sheet and the template, template first, then checked.
