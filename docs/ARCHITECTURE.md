# Architecture: who decides what

The app and the Google Sheet each own different things. Knowing which is which avoids breaking either.

## The app decides (features, access, behaviour)

- **Which features exist, and who gets them.** The GT tracker and the admin tools are switched by flags in the Cloudflare KV profile list (`gt`, `admin`), not by anything in a sheet.
- **All screens and behaviour:** Add, Review, Log, Stats, Settings, GT, themes.
- **The GT rules and numbers** (tags, marks, recoverable marks, Sure-accuracy, Guess-yield). They are computed in `src/gt-core.js`. The sheet only stores the rows.
- **Validation and clean-up on save:** spelling snapped to the existing topic or section, exam checked against the list, tag rules checked.
- **Themes:** saved on the device, not in the sheet.

## The sheet decides (scoring and data)

- **How topics are scored.** Weakness, exam weight, risk and the Red / Yellow / Green colours are **formulas in the sheet**. The app reads the results. This is why changing a weight in Settings re-scores everything at once, and why the sheet still works by hand if the app is down.
- **The data and its history.** Google keeps the version history. Checkpoints lock a version forever.
- **Weights, cut-offs and the exam list.** The app edits them, but they are stored in the sheet (Guide and Exams tabs).

## What this means in practice

- A sheet **without** the GT tabs is fine. The app creates them when GT is switched on and the user opens the GT tab.
- The **core tabs** (Log, Tracker, Priority, Guide, Lists, Exams, Sections, Weak flags) must keep the exact structure the app expects. If someone changes them by hand, the app can break. See [SHEETS.md](SHEETS.md).
- Changing a scoring rule means changing **formulas in every sheet and the template**. Changing a feature or a GT rule means changing **app code**.

## Where the GT data lives, per user

GT data is stored in the **user's own sheet**, in two tabs: **GT Tests** and **GT Questions**. Each user's GT data is separate. The admin cannot open another user's GT data from the admin login, and a user cannot see anyone else's.

| Situation | What happens |
|---|---|
| GT is **off** for a user | The sheet has no GT tabs. They do not see the GT button |
| Admin switches GT **on** | The two tabs are created in that user's sheet the first time they open GT |
| Admin switches GT **off** | The tab and the API are hidden. The data stays in their sheet |

## Checkpoints and backups include GT

Because GT data is part of the sheet:

- A **backup checkpoint** (Settings, or GT → Data) locks in the whole sheet's current version, GT tabs included. It saves the sheet **as it is at that moment**, so press it again after a big session. Restore from **File → Version history**.
- **Restoring a GT backup file** saves a checkpoint first. If that fails, nothing is changed.
- **`node scripts/backup.mjs`** saves every profile's sheet as `.xlsx` and `.json` (GT tabs included) and writes `<name>.gt-backup.json` for sheets that have GT, in the format the app's GT → Data → Restore accepts.

See [GT-TRACKER.md](GT-TRACKER.md) and [../RESTORE.md](../RESTORE.md).

## Data flow

```mermaid
flowchart LR
    U[📱 User] --> A[Worker: features, access, validation, GT metrics]
    A <--> K[(KV: name, sheet id, password hash, admin, gt)]
    A <--> S[(User's own Sheet)]
    S --> F[Formulas: weakness, risk, colours]
    F --> S
```
