// Demo data for the GT Tracker, so you can see the charts.
//   GT_SHEET_ID=<sheet id> node scripts/gt-seed.mjs            adds 5 demo tests (names start with "DEMO ")
//   GT_SHEET_ID=<sheet id> node scripts/gt-seed.mjs --remove   removes every test whose name starts with "DEMO "
// Writes to that one sheet only. Open the app's GT tab at least once first (that creates the GT tabs).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { makeDemo, DEMO_PREFIX, GT_TESTS_TAB, GT_Q_TAB } from "../src/gt-core.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SHEET = process.env.GT_SHEET_ID; // the Google Sheet id of the profile that has GT switched on
if (!SHEET) throw new Error("Set GT_SHEET_ID=<your sheet id> first");
const keyFile = fs.readdirSync(ROOT).find((f) => /^sheets-.*\.json$/.test(f));
if (!keyFile) throw new Error("Service-account key file not found");
const key = JSON.parse(fs.readFileSync(path.join(ROOT, keyFile), "utf8"));

async function token() {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({ iss: key.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 });
  const sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=" + unsigned + "." + sig });
  return (await r.json()).access_token;
}
const tok = await token();
const api = async (p, init = {}) => {
  const r = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + SHEET + p, { ...init, headers: { authorization: "Bearer " + tok, "content-type": "application/json" } });
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j.error || j));
  return j;
};
const R = (tab, a, b) => encodeURIComponent("'" + tab + "'!" + a + (b ? ":" + b : ""));
const meta = await api("?fields=sheets.properties");
const sid = (t) => (meta.sheets.find((s) => s.properties.title === t) || {}).properties;
if (!sid(GT_TESTS_TAB) || !sid(GT_Q_TAB)) throw new Error("GT tabs not found. Open the GT tab in the app once, then run this again.");

if (process.argv.includes("--remove")) {
  const ids = new Set(((await api("/values/" + R(GT_TESTS_TAB, "A2", "B"))).values || []).filter((r) => String(r[1] || "").startsWith(DEMO_PREFIX)).map((r) => r[0]));
  if (!ids.size) { console.log("No demo tests found."); process.exit(0); }
  const runs = async (tab) => {
    const col = ((await api("/values/" + R(tab, "A2", "A"))).values || []).map((r, i) => (ids.has(r[0]) ? i + 1 : -1)).filter((i) => i >= 0);
    const out = [];
    for (let i = col.length - 1; i >= 0; ) { let j = i; while (j > 0 && col[j - 1] === col[j] - 1) j--; out.push({ deleteDimension: { range: { sheetId: sid(tab).sheetId, dimension: "ROWS", startIndex: col[j], endIndex: col[i] + 1 } } }); i = j - 1; }
    return out;
  };
  await api(":batchUpdate", { method: "POST", body: JSON.stringify({ requests: [...(await runs(GT_Q_TAB)), ...(await runs(GT_TESTS_TAB))] }) });
  console.log("Removed", ids.size, "demo tests.");
} else {
  const existing = ((await api("/values/" + R(GT_TESTS_TAB, "A2", "B"))).values || []).some((r) => String(r[1] || "").startsWith(DEMO_PREFIX));
  if (existing) { console.log("Demo tests are already there. Run with --remove first."); process.exit(0); }
  const d = makeDemo();
  const app = (tab, values) => api("/values/" + R(tab, "A1") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { method: "POST", body: JSON.stringify({ values }) });
  await app(GT_TESTS_TAB, d.tests.map((t) => [t.id, t.name, t.date, t.type, t.total, t.notes]));
  await app(GT_Q_TAB, d.questions.map((q) => [q.test_id, q.q_no, q.subject, q.topic, q.result, q.confidence, q.tag, q.subtag, q.note]));
  console.log("Added", d.tests.length, "demo tests with", d.questions.length, "questions. Remove them with: node scripts/gt-seed.mjs --remove");
}
