# GT Tracker (mock tests)

An optional tab for tracking NEET PG mock-test (GT) performance: every question, why it went wrong, and how many marks are recoverable. It is **off by default**. The admin switches it on per user (see [USERS-AND-ADMIN.md](USERS-AND-ADMIN.md)).

## Where the data lives

In the user's **own sheet**, in two tabs the Worker creates the first time the GT tab is opened:

**GT Tests**: `A` id, `B` name, `C` date, `D` type, `E` total questions, `F` notes.

**GT Questions**: `A` test id, `B` question number, `C` subject, `D` topic, `E` result, `F` confidence, `G` tag, `H` subtag, `I` note.

Turning GT off hides the tab and blocks the API. The data stays in the sheet.

## Tags

| Result | Allowed tags |
|---|---|
| Correct | `C-Sure`, `C-Guess` (set automatically from the confidence) |
| Wrong | `W-Notes` (was in my notes, twisted), `W-Silly` (misread stem or negation), `W-5050` (narrowed to two, picked wrong), `W-Gap` (never studied), `W-Never` (low-yield / unreachable) |
| Skipped | `S-Could`, `S-Couldn't` |

`W-Notes` needs a **subtag**: recognition, vocabulary or missing stem data. Confidence is Sure, Guess or 50-50.

Test types: GT, daily test, subject test. Up to 300 questions per test.

## Screens

1. **Tests:** create a test (name, date, type, total, notes) and see all tests. Tap one to open it.
2. Inside a test:
   - **Fast:** one question at a time. Result, then confidence, then tag, then Next. Auto-saves after every tap. Tapping a selected button again clears it. The subject you used last is remembered. Laptop shortcuts: `C/W/S` result, `1/2/3` confidence, `N/I/F/G/X` = W-Notes / W-Silly / W-5050 / W-Gap / W-Never, `J/K` = S-Could / S-Couldn't, `R/B/M` subtags, arrows or Enter to move.
   - **Bulk:** pick Wrong, Guessed (right) or Skipped, then tap question numbers. Everything you do not tap becomes Correct + Sure. Questions you already entered are left alone. Then tag the wrong and skipped ones in Fast.
   - **Results:** the dashboard for that test, with written conclusions.
   - **Rows:** every question; tap one to edit it.
   - **Edit / Delete:** change name, date, type, notes, or delete the test and all its questions. (The question count is fixed once created.)
3. **Trend:** pick All, GT, Daily or Subject. Written conclusions, a line chart, a table, and a subject-wise analysis (most wrong first).
4. **Fix list:** all `W-Notes` and `W-5050` questions with subject, topic, note; filter by subject and subtag. `W-Gap` and `W-Never` are listed separately as log only.
5. **Data:** CSV export (all rows, test summaries), JSON backup, and restore.

## Metrics (per test)

- **Marks** = 4 × correct − wrong.
- **Recoverable marks** = (W-Notes + W-Silly + W-5050) × 5. Flipping a wrong answer gains 4 and removes the −1.
- **Projected score** = marks + recoverable marks.
- **Unrecoverable** = W-Gap + W-Never (a count).
- **Sure-accuracy** = correct among answered questions marked Sure ÷ all answered questions marked Sure.
- **Guess-yield** = correct among answered questions marked Guess or 50-50 ÷ all of those. NEET PG is +4 / −1, so guessing pays off at **20% or better**; the screen says which side you are on. Skipped questions are not counted in either ratio.
- Tag shares in the trend chart are a percentage of the test's total questions.

Ratios with nothing to divide show `–`, never `NaN`.

## Written conclusions

Plain sentences made from your own counts. No AI and nothing is sent anywhere. The rules are in `src/gt-core.js`.

- **One test:** score, comparison with your last test of the same type, biggest mistake tag with advice, marks within reach, Sure-accuracy, guessing, skipped questions, subjects with most mistakes.
- **One test type (GT, Daily, Subject):** improving, slipping or no real change (under 3 points), most common mistake, marks within reach per test, weakest and strongest subjects.
- **All:** no trend, because different test types cannot be compared fairly.
- **Each subject:** Strong (75% or more right), Average (50% or more) or Weak, its main mistake, and topics missed more than once.

Fewer than 5 questions is "too few to judge". To write your own conclusion, use the test's **Notes** box in Edit / Delete.

## Backup and restore (inside the app)

GT data is part of your sheet, so every sheet backup already includes it. Three layers, all in step:

- **Backup checkpoint** (button in Settings and in GT → Data): locks in the current Google version of the whole sheet, GT tabs included. It stays in File → Version history forever.
- **Download backup (JSON)** in GT → Data exports only GT tests and questions.
- **Restore** replaces **all** GT data with a JSON backup file. It asks for confirmation, validates every row, and **saves a checkpoint first**. If the checkpoint fails, nothing is changed.
- `scripts/backup.mjs` saves the GT tabs inside each sheet's `.xlsx` and `.json`, and also writes `<profile>.gt-backup.json` in the same format as the in-app JSON backup, so you can restore GT alone from it.

## Demo data

```bash
node scripts/gt-seed.mjs            # adds 5 tests named "DEMO GT 1".."DEMO GT 5" (1000 questions)
node scripts/gt-seed.mjs --remove   # removes every test whose name starts with "DEMO "
```

The script writes to one sheet: edit `SHEET` at the top of `scripts/gt-seed.mjs` to your own sheet id. Open the GT tab once first so the tabs exist.

## Code

- `src/gt-core.js`: rules and metrics (pure functions; shared by the Worker, the seed script and the tests).
- `src/index.js`: routes `/api/gt/*` (see [API.md](API.md)).
- `src/index.html`: the GT screens (search for "GT Tracker").
- `test/gt-core.test.mjs`: tests for marks, ratios, tag rules, subject breakdown, fix lists, trend, conclusions.
