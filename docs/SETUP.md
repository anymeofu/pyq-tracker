# Setup: deploy from zero

About 20 minutes on a laptop. You need Node.js 18+, a Cloudflare account (free plan is fine) and a Google account.

## 1. Google service account

The Worker reads and writes sheets as a **service account** (a robot Google user).

1. Open console.cloud.google.com and create a project.
2. **APIs & Services → Library**: enable **Google Sheets API** and **Google Drive API** (Drive is used for backup checkpoints).
3. **IAM & Admin → Service Accounts → Create**. Name it `pyq-tracker`. No roles needed.
4. Open the account → **Keys → Add key → Create new key → JSON**. A file downloads. Keep it private. Never commit it.
5. Note its `client_email`. You will share every sheet with this address as **Editor**.

## 2. Make a sheet for the first profile

1. Open `template/Template.xlsx` in Google Drive → **File → Save as Google Sheets**. (Or copy your own template.)
2. **Share** the sheet with the service account's `client_email` as **Editor**.
3. Copy the sheet's link. You will paste it when creating the profile.

Each user needs their own sheet. See [SHEETS.md](SHEETS.md) for what the tabs must contain.

## 2b. The "template" link inside the app

The app shows new users a link to copy a template sheet. It is the constant `TEMPLATE_ID` near the top of the script in `src/index.html`. Upload `template/Template.xlsx` to your own Drive, convert it to a Google Sheet, share it "anyone with the link can view", and put its id in `TEMPLATE_ID`.

## 3. Cloudflare

```bash
npm install -g wrangler
wrangler login
wrangler kv namespace create PROFILES
```

Copy the printed `id`. Then:

```bash
cp wrangler.toml.example wrangler.toml
```

Edit `wrangler.toml` and put your id in `[[kv_namespaces]]`. Change `name` if you want another Worker name.

## 4. Secrets

Run each command; it asks you to paste the value.

```bash
wrangler secret put GOOGLE_CLIENT_EMAIL     # client_email from the JSON key file
wrangler secret put GOOGLE_PRIVATE_KEY      # private_key from the JSON key file (whole value, with the \n characters)
wrangler secret put APP_PASSWORD            # your "setup key": anything long and private
```

`APP_PASSWORD` is only used to create new profiles. Store it in a password manager. It is not saved in any backup, on purpose.

## 5. Deploy

```bash
wrangler deploy
```

Open the URL it prints. On a phone: Share → **Add to Home Screen**.

## 6. Create the first profile and make yourself admin

1. In the app tap **+ Set up a new profile**. Enter a name, a password (at least 4 characters), the sheet link, and the setup key.
2. Make that profile an **admin** (the app cannot do this by itself the first time). Read the profile list, add `"admin": true` (and `"gt": true` if you want the GT tracker), and write it back:

```bash
wrangler kv key get profiles --namespace-id <YOUR_KV_ID> --remote > profiles.json
# edit profiles.json: add  "admin": true  to your entry
wrangler kv key put profiles --namespace-id <YOUR_KV_ID> --remote --path profiles.json
```

KV changes can take up to a minute to show. After that, **Settings → Admin: users** appears for you.

## 7. Add more users

Each new user: make a sheet from the template, share it with the service account, then **Set up a new profile** in the app (needs the setup key). The admin can then reset their password or switch GT on for them. See [USERS-AND-ADMIN.md](USERS-AND-ADMIN.md).

## 8. Backups

```bash
node scripts/backup.mjs
```

See [../RESTORE.md](../RESTORE.md).

## Troubleshooting

| Problem | Likely cause |
|---|---|
| "Couldn't open that Sheet" when creating a profile | The sheet is not shared with the service account as Editor, or the link is wrong |
| "Google auth failed" | Wrong `GOOGLE_PRIVATE_KEY` (paste the whole value) or APIs not enabled |
| Admin / GT does not appear after editing KV | KV is eventually consistent. Wait a minute and reload |
| Everything shows "Logged out" | Password changed. Log in again |
