# Users, passwords and admin

## Who can do what

| Action | Normal user | Admin |
|---|---|---|
| Use the app on their own sheet | yes | yes |
| Change **their own** password (Settings) | yes | yes |
| Rename their own profile | yes | yes |
| Reset **someone else's** password | **no** | yes |
| Switch the GT feature on or off for a user | **no** | yes |
| Create a new profile | needs the **setup key** | needs the **setup key** |

There is no "forgot password" link and no setup-key password reset: only an admin can reset another user's password.

## Profiles

Stored in Cloudflare KV, key `profiles`, a JSON array:

```json
[{ "name": "Dr. Example", "sheetId": "<google sheet id>", "passHash": "<sha256 hex>", "admin": true, "gt": true }]
```

- `name`, `sheetId`, `passHash` are required. `admin` and `gt` are optional flags.
- Passwords are stored as an unsalted SHA-256 hash. Use passwords you do not reuse elsewhere.
- The login is the profile name plus password, sent as headers `x-profile` and `x-app-key` on every API call.

Read and write it:

```bash
wrangler kv key get profiles --namespace-id <KV_ID> --remote
wrangler kv key put profiles --namespace-id <KV_ID> --remote --path profiles.json
```

KV is eventually consistent: a change can take up to about a minute to be seen everywhere.

## Creating a profile

1. The new user needs a sheet made from `template/Template.xlsx`, shared with the service account as **Editor**.
2. In the app: **+ Set up a new profile** → name, password (4+ characters), sheet link, and the **setup key** (`APP_PASSWORD`).
3. The Worker checks it can open the sheet, then saves the profile. The name must be unique (case-insensitive).

## Making someone an admin

Admin is set **by hand in KV** (so nobody can promote themselves from the app). Add `"admin": true` to their entry and write the list back. Keep the number of admins small.

## Admin screen

**Settings → Admin: users** (visible only to admins) lists every profile with two buttons:

- **Reset password:** asks for a new password (4+ characters) and sets it. Tell the user; they can change it again themselves.
- **GT feature: ON / off:** turns the GT tracker on or off for that user. When on, they see the **GT** tab at the next page load. The GT tabs are created in **their own sheet** the first time they open it. Turning it off hides the tab and blocks the API; their data stays in their sheet.

The API refuses these calls for non-admins with `403 Admins only`.

## If the admin forgets their own password

No in-app route exists, by design. Replace the admin's `passHash` in KV with the SHA-256 hex of a new password:

```bash
printf '%s' 'NEW-PASSWORD' | shasum -a 256
```

Put that hex into the profile's `passHash` and write the list back with `wrangler kv key put`.

## Renaming and the profile name

A user can rename their own profile. Flags (`admin`, `gt`) belong to the profile record, so they survive a rename. Names must stay unique.
