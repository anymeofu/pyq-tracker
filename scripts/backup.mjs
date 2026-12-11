// Full local backup: every profile's Google Sheet + the template (as .xlsx AND raw JSON with
// formulas), plus the Cloudflare KV profile list. Run from the project root:
//   TEMPLATE_SHEET_ID=<id> node scripts/backup.mjs     (TEMPLATE_SHEET_ID is optional)
// Output: backups/<date>/ . Needs: the service-account key file in the project root, and
// `npx wrangler` logged in (for the KV profile list).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const KEY_FILE = fs.readdirSync(ROOT).find((f) => /^sheets-.*\.json$/.test(f));
// KV namespace id comes from wrangler.toml. The blank template is backed up too when TEMPLATE_SHEET_ID is set.
const KV_ID = (fs.readFileSync(path.join(ROOT, "wrangler.toml"), "utf8").match(/^id\s*=\s*"([0-9a-f]{32})"/m) || [])[1];
const TEMPLATE_ID = process.env.TEMPLATE_SHEET_ID || "";
if (!KV_ID) throw new Error("No KV namespace id found in wrangler.toml");
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

if (!KEY_FILE) throw new Error("Service-account key file (sheets-*.json) not found in " + ROOT);
const key = JSON.parse(fs.readFileSync(path.join(ROOT, KEY_FILE), "utf8"));

async function token() {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({
    iss: key.client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/drive.readonly",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  });
  const sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=" + unsigned + "." + sig,
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("Google auth failed: " + JSON.stringify(j));
  return j.access_token;
}

const date = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const OUT = path.join(ROOT, "backups", date);
fs.mkdirSync(OUT, { recursive: true });
const tok = await token();
const get = async (url) => {
  const r = await fetch(url, { headers: { authorization: "Bearer " + tok } });
  if (!r.ok) throw new Error(url + " → " + r.status + " " + (await r.text()).slice(0, 200));
  return r;
};

// 1. Profile list from Cloudflare KV (names, sheet IDs, password hashes — no plain passwords).
let profiles = [];
try {
  const raw = execSync(`npx wrangler kv key get profiles --namespace-id ${KV_ID} --remote`, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  profiles = JSON.parse(raw.slice(raw.indexOf("[")));
  fs.writeFileSync(path.join(OUT, "kv-profiles.json"), JSON.stringify(profiles, null, 2));
  console.log("✓ KV profiles:", profiles.map((p) => p.name).join(", "));
} catch (e) {
  console.log("! Could not read KV profiles (is wrangler logged in?) — sheets will still be backed up:", e.message.split("\n")[0]);
}

// 2. Each sheet: .xlsx (open in Excel / re-import into Google Sheets) + JSON (every tab, formulas kept).
const targets = [...(TEMPLATE_ID ? [{ name: "Template", sheetId: TEMPLATE_ID }] : []), ...profiles.map((p) => ({ name: p.name, sheetId: p.sheetId }))];
const manifest = [];
for (const t of targets) {
  const safe = t.name.replace(/[^\w.-]+/g, "_");
  try {
    const xlsx = Buffer.from(await (await get(`https://www.googleapis.com/drive/v3/files/${t.sheetId}/export?mimeType=${encodeURIComponent(XLSX)}`)).arrayBuffer());
    fs.writeFileSync(path.join(OUT, safe + ".xlsx"), xlsx);
    const meta = await (await get(`https://sheets.googleapis.com/v4/spreadsheets/${t.sheetId}?fields=properties.title,sheets.properties,namedRanges`)).json();
    const ranges = meta.sheets.map((s) => "ranges=" + encodeURIComponent("'" + s.properties.title + "'")).join("&");
    const vals = await (await get(`https://sheets.googleapis.com/v4/spreadsheets/${t.sheetId}/values:batchGet?valueRenderOption=FORMULA&${ranges}`)).json();
    const tabs = Object.fromEntries(meta.sheets.map((s, i) => [s.properties.title, vals.valueRanges[i].values || []]));
    fs.writeFileSync(path.join(OUT, safe + ".json"), JSON.stringify({ sheetId: t.sheetId, title: meta.properties.title, sheets: meta.sheets.map((s) => s.properties), namedRanges: meta.namedRanges, tabs }));
    const logRows = (tabs.Log || []).slice(1).filter((r) => r[3]).length;
    // GT tracker data (only sheets that have the GT tabs): also saved in the app's own restore format.
    let gt = null;
    if (tabs["GT Tests"] && tabs["GT Questions"]) {
      const tests = tabs["GT Tests"].slice(1).filter((r) => r[0]).map((r) => ({ id: String(r[0]), name: String(r[1] || ""), date: String(r[2] || ""), type: String(r[3] || ""), total: Number(r[4]) || 0, notes: String(r[5] || "") }));
      const questions = tabs["GT Questions"].slice(1).filter((r) => r[0]).map((r) => ({ test_id: String(r[0]), q_no: Number(r[1]) || 0, subject: String(r[2] || ""), topic: String(r[3] || ""), result: String(r[4] || ""), confidence: String(r[5] || ""), tag: String(r[6] || ""), subtag: String(r[7] || ""), note: String(r[8] || "") }));
      fs.writeFileSync(path.join(OUT, safe + ".gt-backup.json"), JSON.stringify({ app: "gt-tracker", version: 1, exported: date, tests, questions }));
      gt = { tests: tests.length, questions: questions.length };
    }
    manifest.push({ name: t.name, sheetId: t.sheetId, title: meta.properties.title, logRows, gt, xlsxBytes: xlsx.length });
    console.log(`✓ ${t.name}: ${safe}.xlsx (${Math.round(xlsx.length / 1024)} KB), ${safe}.json — ${logRows} Log rows` + (gt ? `, ${safe}.gt-backup.json — ${gt.tests} GT tests, ${gt.questions} GT questions` : ""));
  } catch (e) {
    console.log(`✗ ${t.name}: ${e.message}`);
    manifest.push({ name: t.name, sheetId: t.sheetId, error: e.message });
  }
}
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({ date, manifest }, null, 2));

// 3. Snapshot of the app code itself (so this folder alone can redeploy).
const CODE = path.join(OUT, "app-code");
fs.mkdirSync(path.join(CODE, "src"), { recursive: true });
for (const f of ["wrangler.toml", "README.md", "RESTORE.md", "CLAUDE.md"]) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(CODE, f));
for (const f of fs.readdirSync(path.join(ROOT, "src"))) fs.copyFileSync(path.join(ROOT, "src", f), path.join(CODE, "src", f));
for (const d of ["scripts", "test"]) {
  if (!fs.existsSync(path.join(ROOT, d))) continue;
  fs.mkdirSync(path.join(CODE, d), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, d))) fs.copyFileSync(path.join(ROOT, d, f), path.join(CODE, d, f));
}
console.log("✓ App code copied to", path.relative(ROOT, CODE));
console.log("\nBackup saved in", path.relative(ROOT, OUT));
