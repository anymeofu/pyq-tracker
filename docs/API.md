# API

All routes are on the Worker. Bodies and responses are JSON. Errors return `{ "error": "message" }` with an HTTP status.

**Auth:** every route except the first three below needs headers `x-profile: <profile name>` and `x-app-key: <password>`. Wrong login gives `401`.

## Public (no login)

| Route | Method | What |
|---|---|---|
| `/` | GET | The app page |
| `/api/profiles` | GET | `{ names: [...] }` for the login screen |
| `/api/profile/create` | POST | `{ name, password, sheet, setupKey }`: create a profile (needs `APP_PASSWORD`) |
| `/api/service-account-email` | GET | `{ email }`: the address to share sheets with |

## Core (any logged-in user)

| Route | Method | What |
|---|---|---|
| `/api/ping` | GET | Check the login |
| `/api/pyq` | GET | `{ exams, subjects }`: the PYQ topics for the picker and the Unlog mode tab. Each topic has `t` (name), `n` (the count Marrow shows next to the topic; kept in the data but not shown in the app), `sec` (suggested section) and `e` (indexes into `exams`). Same for every profile |
| `/api/pyq/marks` | GET | `{ marks: [{ subject, topic, colour }] }`: your manual Red / Yellow / Green marks, read from the `PYQ Marks` tab (empty if the tab does not exist yet) |
| `/api/pyq/mark` | POST | `{ subject, topic, colour }`: set a mark (`Red`, `Yellow`, `Green`) or clear it (`""`). The topic must be one of the PYQ topics. Creates the `PYQ Marks` tab on the first mark |
| `/api/options` | GET | `{ subjects, sections, topics, exams, gt, admin }` for the forms |
| `/api/tracker` | GET | `{ rows, flags, cfg, forced }`: Tracker A2:S2000, Weak flags, cut-offs, manual subject / section colours |
| `/api/log` | POST | Add a Log entry. Validates, snaps spellings, returns a `note` if it changed any |
| `/api/logs` | GET | All Log rows (A:K) |
| `/api/log/update` | POST | `{ row, ...fields }`: edit a Log row (checks the row still matches) |
| `/api/log/delete` | POST | `{ row }`: delete one Log row |
| `/api/log/delete-bulk` | POST | `{ rows: [...] }`: delete many |
| `/api/log/import` | POST | `{ rows: [...] }`: append CSV rows; reports problems per row |
| `/api/force` | POST | `{ row, subject, topic, colour }`: force a topic's colour (Tracker S) |
| `/api/force/bulk` | POST | `{ items: [{ row, colour }] }`: force many topics |
| `/api/force/group` | POST | `{ subject, section, colour }`: force a subject (section `""`) or section colour (Weak flags H:J). Empty colour clears |
| `/api/settings` | GET | `{ weights, exams }` |
| `/api/settings/weights` | POST | Save the 15 weights (refuses if Guide A16 is not the expected label) |
| `/api/settings/exams` | POST | `{ exams: [{ name, weight }] }`: replaces the exam list; refuses to remove or rename an exam used in the Log |
| `/api/backup/pin` | POST | Mark the sheet's latest Drive revision "keep forever" |
| `/api/profile/rename` | POST | `{ newName }` |
| `/api/profile/password` | POST | `{ newPassword }`: change **your own** password |

## Admin only (`403` otherwise)

| Route | Method | What |
|---|---|---|
| `/api/admin/users` | GET | `{ users: [{ name, gt, admin }] }` |
| `/api/admin/user` | POST | `{ targetName, newPassword? , gt? }`: reset a password and/or switch GT on or off |

## GT tracker (only for profiles with `gt: true`, otherwise `404`)

| Route | Method | What |
|---|---|---|
| `/api/gt/data` | GET | `{ tests, questions, summary, testTypes }`. Creates the GT tabs on first call. `summary` has per-test metrics and conclusions, plus `byType` (all, GT, daily test, subject test) with trend points, subject analysis and conclusions |
| `/api/gt/test` | POST | `{ name, date, type, total, notes }`: create a test and its blank question rows |
| `/api/gt/test/edit` | POST | `{ id, name, date, type, notes }` |
| `/api/gt/test/delete` | POST | `{ id }`: delete the test and its questions |
| `/api/gt/q` | POST | `{ items: [full question rows with their sheet `row`] }`: save one or many. Validates tags; `409` if the sheet row changed |
| `/api/gt/restore` | POST | `{ tests, questions, confirm: "replace" }`: replace all GT data |

## Notes

- The Worker never trusts the client's row numbers blindly: update and delete calls re-read the row first and return `409` ("refresh and try again") if it moved.
- Google access tokens are cached in the Worker for their lifetime.
- There is no rate limiting in the app; Cloudflare's own limits apply.
