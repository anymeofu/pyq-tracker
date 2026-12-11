# PYQ Tracker — Backup & Restore Guide

Short steps. If you'd rather an AI does it, open this folder in Claude Code and say:
**"Read CLAUDE.md and restore everything from the latest backup."**

---

## What is backed up, and where

Everything is in `backups/<date>/`:

| File | What it is |
|---|---|
| `<Profile_name>.xlsx` | One file per profile: all tabs — all tabs, formulas, dropdowns, colours |
| `Template.xlsx` | The blank template new users copy |
| `*.json` | Same sheets as raw data with formulas (second safety copy) |
| `*.gt-backup.json` | GT tracker data only, in the format the app's GT → Data → Restore accepts (only for sheets with GT) |
| `kv-profiles.json` | Profile list: names, which sheet each uses, password *hashes* |
| `app-code/` | The whole app, ready to deploy |
| `manifest.json` | What was saved and how many Log rows each had |

## Make a fresh backup (do this before big changes)

In Terminal, in this folder:

```bash
node scripts/backup.mjs
```

---

## Restore a sheet (if data got deleted or broken)

**Easiest first:** in the Google Sheet, **File → Version history**. Pick a time before the problem → **Restore this version**. Checkpoints made with the app's "Save a backup checkpoint" button are kept forever there.

**If the sheet itself is gone:**

1. Go to drive.google.com → **New → File upload** → pick e.g. `backups/<date>/<Profile_name>.xlsx`.
2. Open it → **File → Save as Google Sheets**.
3. **Share** it with the service account's `client_email` as **Editor**.
4. Copy the new sheet's link and tell an AI: *"Point profile <name> at this sheet"* (CLAUDE.md explains how), or create a new profile in the app with this link.

## Redeploy the app (if the website is broken or deleted)

You need: Node.js installed, and a Cloudflare login.

```bash
npx wrangler login
```

```bash
npx wrangler deploy
```

If the Cloudflare project was deleted completely, the secrets must be set again (one at a time; each asks you to paste the value):

```bash
npx wrangler secret put GOOGLE_CLIENT_EMAIL
```

```bash
npx wrangler secret put GOOGLE_PRIVATE_KEY
```

```bash
npx wrangler secret put APP_PASSWORD
```

- `GOOGLE_CLIENT_EMAIL` and `GOOGLE_PRIVATE_KEY`: copy `client_email` and `private_key` from the `sheets-….json` key file in this folder.
- `APP_PASSWORD`: your **setup key**. It is **not** stored in any backup on purpose — keep it in your password manager.

Then bring back the profile list:

```bash
npx wrangler kv key put profiles --namespace-id <KV_ID> --remote --path backups/<date>/kv-profiles.json
```

(If the KV namespace was deleted too, create one with `npx wrangler kv namespace create PROFILES`, put its new id in `wrangler.toml`, and use that id above.)

Passwords stay the same, because only their hashes are stored.

---

## Restore only the GT data

Open the app → **GT** → **Data** → choose the `*.gt-backup.json` file under Restore. It replaces all GT data, after saving a checkpoint of the sheet first.

## If the admin forgets their password

There is no setup-key reset any more. Put the SHA-256 hex of a new password into that profile's `passHash` in KV (`printf '%s' 'NEW' | shasum -a 256`, then `wrangler kv key put profiles ...`). See docs/USERS-AND-ADMIN.md.

## Keep safe

- **The key file** `sheets-….json` — without it the app can't reach the sheets. Keep a copy somewhere private (not public, not shared).
- **Your setup key** (APP_PASSWORD).
- This whole folder.
