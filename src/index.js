import page from "./index.html";
import { buildPyq } from "./pyq-data.js";
import { GT_TESTS_TAB, GT_Q_TAB, GT_TEST_HEADER, GT_Q_HEADER, TEST_TYPES, MAX_QUESTIONS, validateQuestion, buildSummary } from "./gt-core.js";


const DEFAULT_SUBJECTS = ["Anatomy","Physiology","Biochemistry","Pathology","Pharmacology","Microbiology","Forensic Medicine","PSM","Medicine","Surgery","OBG","Pediatrics","Orthopedics","ENT","Ophthalmology","Anesthesia","Dermatology","Psychiatry","Radiology"];
const EXAMS_RANGE = "Exams!A2:B51"; // editable list of exams + weight per repeat (Tracker reads it)
const ATTEMPTS = ["GT", "Test", "Practice"];
const RESULTS = ["Right", "Wrong"];
const NODES = ["Recognition", "Vocabulary", "Missing stem data", "Recall Error", "Error Judgement", ""];
const COLOURS = ["Red", "Yellow", "Green", ""];
const SUBJECTS_RANGE = "Lists!A1:S1";
const WEIGHTS_RANGE_A = "Guide!A16:A30";
const WEIGHTS_RANGE_B = "Guide!B16:B30";
const WEIGHTS_ROWS = 15;
const WEIGHTS_FIRST_LABEL = "GT mistake weight";

let tokenCache = null;

const b64url = (buf) => {
  const bytes = typeof buf === "string" ? new TextEncoder().encode(buf) : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function getToken(env) {
  if (tokenCache && tokenCache.exp > Date.now() + 60000) return tokenCache.token;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: env.GOOGLE_CLIENT_EMAIL,
    scope: "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const pem = env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/, "").replace(/-----END PRIVATE KEY-----/, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(header + "." + claim));
  const jwt = header + "." + claim + "." + b64url(sig);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + jwt,
  });
  const data = await res.json();
  if (!data.access_token) throw new Error("Google auth failed: " + JSON.stringify(data));
  tokenCache = { token: data.access_token, exp: Date.now() + (data.expires_in || 3600) * 1000 };
  return tokenCache.token;
}

async function sheetsFor(env, sheetId, path, init = {}) {
  const token = await getToken(env);
  const res = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + sheetId + path, {
    ...init,
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data.error && data.error.message) || "Sheets API error");
  return data;
}

async function sheets(ctx, path, init = {}) {
  return sheetsFor(ctx.env, ctx.sheetId, path, init);
}

async function drive(ctx, path, init = {}) {
  const token = await getToken(ctx.env);
  const res = await fetch("https://www.googleapis.com/drive/v3/files/" + ctx.sheetId + path, {
    ...init,
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data.error && data.error.message) || "Drive API error");
  return data;
}

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

const clean = (v) => {
  v = String(v == null ? "" : v).trim().slice(0, 2000);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
};

function serialToISO(n) {
  return new Date(Math.round((Number(n) - 25569) * 86400 * 1000)).toISOString().slice(0, 10);
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function getProfiles(env) {
  const raw = await env.PROFILES.get("profiles");
  return raw ? JSON.parse(raw) : [];
}

async function saveProfiles(env, list) {
  await env.PROFILES.put("profiles", JSON.stringify(list));
}

async function resolveProfile(env, request) {
  const name = (request.headers.get("x-profile") || "").trim();
  const key = request.headers.get("x-app-key") || "";
  if (!name || !key) return null;
  const profiles = await getProfiles(env);
  const p = profiles.find((p) => p.name === name);
  if (!p) return null;
  const hash = await sha256Hex(key);
  if (hash !== p.passHash) return null;
  return p;
}

function extractSheetId(input) {
  const s = String(input || "");
  const m = s.match(/[-\w]{25,}/);
  return m ? m[0] : "";
}

const parseExams = (vals) => (vals || [])
  .filter((r) => r[0] && String(r[0]).trim())
  .map((r) => ({ name: String(r[0]).trim(), weight: r[1] === undefined || r[1] === "" ? 0 : Number(r[1]) }));

function buildEntryValues(b, examNames) {
  const subject = String(b.subject || "");
  const exam = String(b.exam || "");
  const attempt = String(b.attempt || "");
  const result = String(b.result || "");
  const node = String(b.node || "");
  const topic = String(b.topic || "").trim();
  if (!subject || !topic) return { error: "Subject and topic are required" };
  if ((exam && !examNames.includes(exam)) || !ATTEMPTS.includes(attempt) || !RESULTS.includes(result) || !NODES.includes(node))
    return { error: "Invalid option" };
  const date = b.date && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  return {
    values: [[
      date, subject, clean(b.section), clean(topic), exam, clean(b.ref), attempt, result,
      result === "Wrong" ? node : "", clean(b.note), clean(b.link),
    ]],
  };
}

// Chill mode data: PYQ topics already tagged with the exams they were asked in (see src/pyq-data.js).
const PYQ = buildPyq();

// ---- PYQ marks (Unlog mode): a manual Red / Yellow / Green per PYQ topic, kept in the profile's own sheet ----
// The tab is created the first time a mark is saved, so a sheet that never uses it does not have it.
const MARKS_TAB = "PYQ Marks";
const MARKS_HEADER = ["Subject", "Topic", "Colour", "Updated"];
const marksEnsured = new Set();
const marksRange = (a, b) => encodeURIComponent("'" + MARKS_TAB + "'!" + a + (b ? ":" + b : ""));

async function marksEnsure(ctx) {
  const meta = await sheets(ctx, "?fields=sheets.properties.title");
  if (!meta.sheets.some((x) => x.properties.title === MARKS_TAB)) {
    await sheets(ctx, ":batchUpdate", { method: "POST", body: JSON.stringify({ requests: [
      { addSheet: { properties: { title: MARKS_TAB, gridProperties: { rowCount: 3000, columnCount: MARKS_HEADER.length, frozenRowCount: 1 } } } },
    ] }) });
    await sheets(ctx, "/values/" + marksRange("A1", "D1") + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: [MARKS_HEADER] }) });
  }
  marksEnsured.add(ctx.sheetId);
}

async function marksRead(ctx) {
  try {
    const d = await sheets(ctx, "/values/" + marksRange("A2", "C3000"));
    return d.values || [];
  } catch (e) {
    if (/unable to parse range|not found/i.test(e.message)) return []; // tab not created yet
    throw e;
  }
}

async function handlePyqMarks(ctx) {
  const rows = await marksRead(ctx);
  return json({ marks: rows.filter((r) => r[0] && r[1] && ["Red", "Yellow", "Green"].includes(r[2])).map((r) => ({ subject: r[0], topic: r[1], colour: r[2] })) });
}

async function handlePyqMark(ctx, b) {
  const subject = String(b.subject || ""), colour = String(b.colour || "");
  if (!COLOURS.includes(colour)) return json({ error: "Invalid colour" }, 400);
  const topic = ((PYQ.subjects[subject] || []).find((t) => t.t.toLowerCase() === String(b.topic || "").trim().toLowerCase()) || {}).t;
  if (!topic) return json({ error: "Unknown PYQ topic" }, 400);
  const rows = await marksRead(ctx);
  const idx = rows.findIndex((r) => r && r[0] === subject && String(r[1] || "").toLowerCase() === topic.toLowerCase());
  if (colour === "") {
    if (idx >= 0) await sheets(ctx, "/values/" + marksRange("A" + (idx + 2), "D" + (idx + 2)) + ":clear", { method: "POST", body: "{}" });
    return json({ ok: true });
  }
  if (!marksEnsured.has(ctx.sheetId)) await marksEnsure(ctx);
  let at = idx;
  if (at < 0) { at = rows.findIndex((r) => !r || !r[0]); if (at < 0) at = rows.length; }
  const row = at + 2;
  if (row > 3000) return json({ error: "PYQ Marks is full (3000 rows)" }, 400);
  const date = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  await sheets(ctx, "/values/" + marksRange("A" + row, "D" + row) + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: [[subject, topic, colour, date]] }) });
  return json({ ok: true });
}

async function handleOptions(ctx) {
  const data = await sheets(ctx, "/values:batchGet?ranges=Sections!A2:B400&ranges=Tracker!A2:C2000&ranges=" + encodeURIComponent(SUBJECTS_RANGE) + "&ranges=" + encodeURIComponent(EXAMS_RANGE));
  const sections = {};
  const topics = {};
  for (const [s, sec] of data.valueRanges[0].values || []) {
    if (!s || !sec) continue;
    (sections[s] = sections[s] || []);
    if (!sections[s].includes(sec)) sections[s].push(sec);
  }
  for (const [s, sec, t] of data.valueRanges[1].values || []) {
    if (!s || !t) continue;
    (topics[s] = topics[s] || []).push({ topic: t, section: sec || "" });
    if (sec) {
      (sections[s] = sections[s] || []);
      if (!sections[s].includes(sec)) sections[s].push(sec);
    }
  }
  const subjRow = (data.valueRanges[2].values || [])[0] || [];
  const customSubjects = subjRow.map((v) => (v || "").trim()).filter(Boolean);
  const subjects = customSubjects.length ? customSubjects : DEFAULT_SUBJECTS;
  return json({ subjects, sections, topics, exams: parseExams(data.valueRanges[3].values), gt: !!ctx.gt, admin: !!ctx.admin });
}

async function handleTracker(ctx) {
  const data = await sheets(ctx, "/values:batchGet?ranges=Tracker!A2:S2000&ranges=" + encodeURIComponent("'Weak flags'!A2:J400") + "&ranges=" + encodeURIComponent(WEIGHTS_RANGE_B));
  // Cut-offs so the app can re-score topics for a single exam (Guide B20/B21 topic, B27-B30 section/subject).
  const w = (data.valueRanges[2].values || []).map((r) => Number(r[0]));
  const cfg = { yellow: w[4], red: w[5], secY: w[11], secR: w[12], subY: w[13], subR: w[14] };
  const rows = (data.valueRanges[0].values || []).map((r, i) => ({ row: i + 2, v: r })).filter((x) => x.v[2]);
  const flags = (data.valueRanges[1].values || [])
    .filter((r) => r[0] && r[1])
    .map((r) => ({ subject: r[0], section: r[1], redTopics: Number(r[2]) || 0, sectionStatus: r[3] || "", weakSections: Number(r[4]) || 0, subjectStatus: r[5] || "" }));
  const forced = (data.valueRanges[1].values || []).slice(0, 199)
    .filter((r) => r[7] && r[9]).map((r) => ({ subject: r[7], section: r[8] || "", colour: r[9] }));
  return json({ rows, flags, cfg, forced });
}

// Keeps user-typed topics/sections consistent with preloaded (Sections tab) and
// already-logged ones. The Tracker lists UNIQUE(subject, section, topic), which is
// case-sensitive, but counts with COUNTIFS(subject, topic), which is not — so a
// topic typed in a different case, or logged under a second section, would show as
// two Tracker rows that both carry the full counts.
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();

async function loadCanon(ctx, skipRow) {
  const d = await sheets(ctx, "/values:batchGet?ranges=Sections!A2:B400&ranges=Log!B2:D5000&ranges=" + encodeURIComponent(EXAMS_RANGE));
  const sec = {};
  const top = {};
  const addSec = (s, x) => {
    if (!s || !x) return;
    const m = (sec[norm(s)] = sec[norm(s)] || {});
    if (!m[norm(x)]) m[norm(x)] = String(x).trim();
  };
  for (const [s, x] of d.valueRanges[0].values || []) addSec(s, x);
  const log = d.valueRanges[1].values || [];
  log.forEach(([s, x, t], i) => {
    if (i + 2 === skipRow || !s || !t) return;
    addSec(s, x);
    const m = (top[norm(s)] = top[norm(s)] || {});
    if (!m[norm(t)]) m[norm(t)] = { topic: String(t).trim(), section: String(x || "").trim() };
  });
  return { sec, top, log, exams: parseExams(d.valueRanges[2].values).map((e) => e.name) };
}

// values: one Log row [date, subject, section, topic, ...]. Mutates it; returns a note or "".
function canonRow(c, values) {
  const s = norm(values[1]);
  const t = (c.top[s] || {})[norm(values[3])];
  const notes = [];
  if (t) {
    if (t.topic !== values[3]) notes.push("topic spelled as “" + t.topic + "”");
    if (norm(t.section) !== norm(values[2])) notes.push("kept in section “" + (t.section || "none") + "”");
    values[3] = t.topic;
    values[2] = t.section;
    return notes.length ? "Matched existing topic: " + notes.join(", ") : "";
  }
  if (values[2]) {
    const known = (c.sec[s] || {})[norm(values[2])];
    if (known && known !== values[2]) notes.push("section spelled as “" + known + "”");
    if (known) values[2] = known;
    else (c.sec[s] = c.sec[s] || {})[norm(values[2])] = values[2];
  }
  (c.top[s] = c.top[s] || {})[norm(values[3])] = { topic: values[3], section: values[2] };
  return notes.length ? "Matched " + notes.join(", ") : "";
}

async function handleLog(ctx, b) {
  const canon = await loadCanon(ctx);
  const v = buildEntryValues(b, canon.exams);
  if (v.error) return json({ error: v.error }, 400);
  const note = canonRow(canon, v.values[0]);

  const vals = canon.log;
  let idx = vals.findIndex((r) => !r || !r[2]);
  if (idx === -1) idx = vals.length;
  const row = idx + 2;
  if (row > 5000) return json({ error: "Log is full (5000 rows)" }, 400);

  await sheets(ctx, "/values/Log!A" + row + ":K" + row + "?valueInputOption=USER_ENTERED", {
    method: "PUT",
    body: JSON.stringify({ values: v.values }),
  });
  return json({ ok: true, row, note, topic: v.values[0][3], section: v.values[0][2] });
}

async function handleForce(ctx, b) {
  const colour = String(b.colour || "");
  if (!COLOURS.includes(colour)) return json({ error: "Invalid colour" }, 400);
  const row = parseInt(b.row, 10);
  if (!row || row < 2 || row > 2000) return json({ error: "Bad row" }, 400);
  const check = await sheets(ctx, "/values/Tracker!A" + row + ":C" + row);
  const r = (check.values || [[]])[0];
  if (r[0] !== b.subject || r[2] !== b.topic) return json({ error: "Tracker changed, refresh and try again" }, 409);
  await sheets(ctx, "/values/Tracker!S" + row + "?valueInputOption=RAW", {
    method: "PUT",
    body: JSON.stringify({ values: [[colour]] }),
  });
  return json({ ok: true });
}

// Manual colour for a whole subject (section "") or one section. Stored in 'Weak flags'!H2:J200.
async function handleForceGroup(ctx, b) {
  const subject = String(b.subject || "").trim(), section = String(b.section || "").trim(), colour = String(b.colour || "");
  if (!subject || !COLOURS.includes(colour)) return json({ error: "Bad request" }, 400);
  const R = encodeURIComponent("'Weak flags'!H2:J200");
  const cur = ((await sheets(ctx, "/values/" + R)).values || []).filter((r) => r[0] && r[2]);
  const same = (r) => norm(r[0]) === norm(subject) && norm(r[1] || "") === norm(section);
  const list = cur.filter((r) => !same(r)).map((r) => [r[0], r[1] || "", r[2]]);
  if (colour) list.push([subject, section, colour]);
  if (list.length > 199) return json({ error: "Too many forced colours" }, 400);
  while (list.length < 199) list.push(["", "", ""]);
  await sheets(ctx, "/values/" + R + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: list }) });
  return json({ ok: true });
}

// ---------- GT Tracker (owner only) ----------
const gtEnsured = new Set(); // sheet ids whose GT tabs we already checked in this Worker instance
const gtQRange = (a, b) => encodeURIComponent("'" + GT_Q_TAB + "'!" + a + (b ? ":" + b : ""));
const gtTRange = (a, b) => encodeURIComponent("'" + GT_TESTS_TAB + "'!" + a + (b ? ":" + b : ""));

// Creates the two GT tabs the first time, and returns their sheetIds.
async function gtEnsure(ctx) {
  const meta = await sheets(ctx, "?fields=sheets.properties");
  const find = (t) => (meta.sheets.find((x) => x.properties.title === t) || {}).properties;
  let tp = find(GT_TESTS_TAB), qp = find(GT_Q_TAB);
  if (!tp || !qp) {
    const requests = [];
    if (!tp) requests.push({ addSheet: { properties: { title: GT_TESTS_TAB, gridProperties: { rowCount: 500, columnCount: GT_TEST_HEADER.length, frozenRowCount: 1 } } } });
    if (!qp) requests.push({ addSheet: { properties: { title: GT_Q_TAB, gridProperties: { rowCount: 3000, columnCount: GT_Q_HEADER.length, frozenRowCount: 1 } } } });
    await sheets(ctx, ":batchUpdate", { method: "POST", body: JSON.stringify({ requests }) });
    await sheets(ctx, "/values:batchUpdate", { method: "POST", body: JSON.stringify({ valueInputOption: "RAW", data: [
      ...(!tp ? [{ range: GT_TESTS_TAB + "!A1", values: [GT_TEST_HEADER] }] : []),
      ...(!qp ? [{ range: GT_Q_TAB + "!A1", values: [GT_Q_HEADER] }] : []),
    ] }) });
    const meta2 = await sheets(ctx, "?fields=sheets.properties");
    const f2 = (t) => meta2.sheets.find((x) => x.properties.title === t).properties;
    tp = f2(GT_TESTS_TAB); qp = f2(GT_Q_TAB);
  }
  gtEnsured.add(ctx.sheetId);
  return { testsSheetId: tp.sheetId, qSheetId: qp.sheetId };
}

const gtTest = (r, i) => ({ row: i + 2, id: String(r[0]), name: String(r[1] || ""), date: String(r[2] || ""), type: String(r[3] || ""), total: Number(r[4]) || 0, notes: String(r[5] || "") });
const gtQ = (r, i) => ({ row: i + 2, test_id: String(r[0]), q_no: Number(r[1]) || 0, subject: String(r[2] || ""), topic: String(r[3] || ""), result: String(r[4] || ""), confidence: String(r[5] || ""), tag: String(r[6] || ""), subtag: String(r[7] || ""), note: String(r[8] || "") });
const gtQValues = (q) => [q.test_id, q.q_no, q.subject || "", q.topic || "", q.result || "", q.confidence || "", q.tag || "", q.subtag || "", q.note || ""];
const cleanQ = (q) => ({ ...q, subject: String(q.subject || "").trim(), topic: String(q.topic || "").trim(), note: String(q.note || "").replace(/\s+/g, " ").trim().slice(0, 300) });

async function gtRead(ctx) {
  const d = await sheets(ctx, "/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&ranges=" + gtTRange("A2", "F") + "&ranges=" + gtQRange("A2", "I"));
  const tests = (d.valueRanges[0].values || []).map(gtTest).filter((t) => t.id);
  const questions = (d.valueRanges[1].values || []).map(gtQ).filter((q) => q.test_id);
  return { tests, questions };
}

async function handleGtData(ctx) {
  if (!gtEnsured.has(ctx.sheetId)) await gtEnsure(ctx);
  const { tests, questions } = await gtRead(ctx);
  return json({ tests, questions, summary: buildSummary(tests, questions), testTypes: TEST_TYPES });
}

async function handleGtCreateTest(ctx, b) {
  if (!gtEnsured.has(ctx.sheetId)) await gtEnsure(ctx);
  const name = String(b.name || "").trim().slice(0, 100);
  const total = parseInt(b.total, 10);
  const type = String(b.type || "GT");
  const date = String(b.date || "").slice(0, 10);
  if (!name) return json({ error: "Give the test a name" }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: "Pick a date" }, 400);
  if (!TEST_TYPES.includes(type)) return json({ error: "Bad test type" }, 400);
  if (!(total >= 1 && total <= MAX_QUESTIONS)) return json({ error: "Total questions must be 1 to " + MAX_QUESTIONS }, 400);
  const id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const app = (range, values) => sheets(ctx, "/values/" + range + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { method: "POST", body: JSON.stringify({ values }) });
  await app(gtTRange("A1"), [[id, name, date, type, total, String(b.notes || "").trim().slice(0, 500)]]);
  const rows = [];
  for (let i = 1; i <= total; i++) rows.push([id, i, "", "", "", "", "", "", ""]);
  await app(gtQRange("A1"), rows);
  return json({ ok: true, id });
}

// Saves one or many full question rows. Each item carries its sheet row; we check the row still holds that test+question.
async function handleGtSaveQuestions(ctx, b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length || items.length > MAX_QUESTIONS) return json({ error: "Bad items" }, 400);
  const clean = [];
  for (const it of items) {
    const row = parseInt(it.row, 10);
    if (!row || row < 2) return json({ error: "Bad row" }, 400);
    const q = cleanQ(it);
    const err = validateQuestion(q);
    if (err) return json({ error: "Q" + q.q_no + ": " + err }, 400);
    clean.push({ row, q });
  }
  let ids;
  if (clean.length <= 10) {
    const d = await sheets(ctx, "/values:batchGet?ranges=" + clean.map((c) => gtQRange("A" + c.row, "B" + c.row)).join("&ranges="));
    ids = clean.map((c, i) => (d.valueRanges[i].values || [[]])[0]);
  } else {
    const all = ((await sheets(ctx, "/values/" + gtQRange("A2", "B"))).values || []);
    ids = clean.map((c) => all[c.row - 2] || []);
  }
  for (let i = 0; i < clean.length; i++) {
    const [tid, qno] = ids[i] || [];
    if (String(tid) !== String(clean[i].q.test_id) || Number(qno) !== Number(clean[i].q.q_no)) return json({ error: "Sheet changed, refresh and try again" }, 409);
  }
  await sheets(ctx, "/values:batchUpdate", { method: "POST", body: JSON.stringify({
    valueInputOption: "RAW",
    data: clean.map((c) => ({ range: GT_Q_TAB + "!C" + c.row + ":I" + c.row, values: [gtQValues(c.q).slice(2)] })),
  }) });
  return json({ ok: true, count: clean.length });
}

// Edits a test's name, date, type and notes (the question count stays as created).
async function handleGtEditTest(ctx, b) {
  const id = String(b.id || "");
  const name = String(b.name || "").trim().slice(0, 100), type = String(b.type || ""), date = String(b.date || "").slice(0, 10);
  if (!id || !name) return json({ error: "Give the test a name" }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: "Pick a date" }, 400);
  if (!TEST_TYPES.includes(type)) return json({ error: "Bad test type" }, 400);
  const ids = ((await sheets(ctx, "/values/" + gtTRange("A2", "A"))).values || []).map((r) => String(r[0]));
  const i = ids.indexOf(id);
  if (i < 0) return json({ error: "Test not found" }, 404);
  const row = i + 2;
  await sheets(ctx, "/values:batchUpdate", { method: "POST", body: JSON.stringify({ valueInputOption: "RAW", data: [
    { range: GT_TESTS_TAB + "!B" + row + ":D" + row, values: [[name, date, type]] },
    { range: GT_TESTS_TAB + "!F" + row, values: [[String(b.notes || "").trim().slice(0, 500)]] },
  ] }) });
  return json({ ok: true });
}

async function handleGtDeleteTest(ctx, b) {
  const id = String(b.id || "");
  if (!id) return json({ error: "Bad id" }, 400);
  const { testsSheetId, qSheetId } = await gtEnsure(ctx);
  const d = await sheets(ctx, "/values:batchGet?ranges=" + gtTRange("A2", "A") + "&ranges=" + gtQRange("A2", "A"));
  const tRows = (d.valueRanges[0].values || []).map((r, i) => (String(r[0]) === id ? i + 1 : -1)).filter((i) => i >= 0);
  const qRows = (d.valueRanges[1].values || []).map((r, i) => (String(r[0]) === id ? i + 1 : -1)).filter((i) => i >= 0);
  if (!tRows.length) return json({ error: "Test not found" }, 404);
  const runs = (idx, sheetId) => {
    const out = [];
    for (let i = idx.length - 1; i >= 0; ) { // bottom-up so earlier row numbers stay valid
      let j = i;
      while (j > 0 && idx[j - 1] === idx[j] - 1) j--;
      out.push({ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: idx[j], endIndex: idx[i] + 1 } } });
      i = j - 1;
    }
    return out;
  };
  await sheets(ctx, ":batchUpdate", { method: "POST", body: JSON.stringify({ requests: [...runs(qRows, qSheetId), ...runs(tRows, testsSheetId)] }) });
  return json({ ok: true, removed: qRows.length });
}

// Replaces ALL GT data with a backup file's contents.
async function handleGtRestore(ctx, b) {
  const tests = Array.isArray(b.tests) ? b.tests : [], questions = Array.isArray(b.questions) ? b.questions : [];
  if (b.confirm !== "replace") return json({ error: "Restore needs confirmation" }, 400);
  if (tests.length > 400 || questions.length > 40000) return json({ error: "Backup too big" }, 400);
  const ids = new Set();
  for (const t of tests) {
    if (!t.id || !t.name || !TEST_TYPES.includes(t.type) || !(t.total >= 1 && t.total <= MAX_QUESTIONS) || ids.has(String(t.id))) return json({ error: "Bad test in backup: " + (t.name || t.id) }, 400);
    ids.add(String(t.id));
  }
  const qs = questions.map(cleanQ);
  for (const q of qs) {
    const err = ids.has(String(q.test_id)) ? validateQuestion(q) : "unknown test";
    if (err) return json({ error: "Bad question in backup (" + q.test_id + " Q" + q.q_no + "): " + err }, 400);
  }
  // Safety net: lock in the current Sheet version (GT included) before anything is replaced.
  try { await pinLatestRevision(ctx); } catch (e) { return json({ error: "Could not save a safety checkpoint first, so nothing was changed: " + e.message }, 500); }
  await gtEnsure(ctx);
  await sheets(ctx, "/values:batchClear", { method: "POST", body: JSON.stringify({ ranges: [GT_TESTS_TAB + "!A2:F", GT_Q_TAB + "!A2:I"] }) });
  const app = (range, values) => values.length ? sheets(ctx, "/values/" + range + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { method: "POST", body: JSON.stringify({ values }) }) : null;
  await app(gtTRange("A1"), tests.map((t) => [String(t.id), String(t.name).slice(0, 100), String(t.date || ""), t.type, Number(t.total), String(t.notes || "").slice(0, 500)]));
  for (let i = 0; i < qs.length; i += 2000) await app(gtQRange("A1"), qs.slice(i, i + 2000).map(gtQValues));
  return json({ ok: true, tests: tests.length, questions: qs.length });
}

async function handleLogs(ctx) {
  const data = await sheets(ctx, "/values/Log!A2:K5000?valueRenderOption=UNFORMATTED_VALUE");
  const vals = data.values || [];
  const rows = [];
  vals.forEach((r, i) => {
    if (!r[0]) return;
    const row = r.slice();
    while (row.length < 11) row.push("");
    row[0] = typeof row[0] === "number" ? serialToISO(row[0]) : String(row[0]);
    rows.push({ row: i + 2, v: row });
  });
  return json({ rows });
}

async function handleUpdateLog(ctx, b) {
  const row = parseInt(b.row, 10);
  if (!row || row < 2 || row > 5000) return json({ error: "Bad row" }, 400);
  const canon = await loadCanon(ctx, row);
  const v = buildEntryValues(b, canon.exams);
  if (v.error) return json({ error: v.error }, 400);
  const note = canonRow(canon, v.values[0]);
  await sheets(ctx, "/values/Log!A" + row + ":K" + row + "?valueInputOption=USER_ENTERED", {
    method: "PUT",
    body: JSON.stringify({ values: v.values }),
  });
  return json({ ok: true, row, note });
}

async function handleDeleteLog(ctx, b) {
  const row = parseInt(b.row, 10);
  if (!row || row < 2 || row > 5000) return json({ error: "Bad row" }, 400);
  await sheets(ctx, "/values/Log!A" + row + ":K" + row + ":clear", { method: "POST" });
  return json({ ok: true });
}

async function handleImportLogs(ctx, b) {
  const input = Array.isArray(b.rows) ? b.rows : [];
  if (!input.length) return json({ error: "No rows to import" }, 400);
  if (input.length > 1000) return json({ error: "Import at most 1000 rows at a time" }, 400);
  const canon = await loadCanon(ctx);
  const values = [];
  const errors = [];
  input.forEach((r, i) => {
    const a = Array.isArray(r) ? r : [];
    const date = String(a[0] || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { errors.push("Row " + (i + 1) + ": date must be YYYY-MM-DD"); return; }
    const exam = String(a[4] || "").trim();
    const v = buildEntryValues({
      date, subject: String(a[1] || "").trim(), section: a[2], topic: a[3], exam, ref: a[5],
      attempt: String(a[6] || "").trim(), result: String(a[7] || "").trim(), node: String(a[8] || "").trim(), note: a[9], link: a[10],
    }, canon.exams);
    if (v.error) errors.push("Row " + (i + 1) + ": " + (exam && !canon.exams.includes(exam) ? "exam “" + exam + "” is not in your exam list (add it in Settings first)" : v.error));
    else values.push(v.values[0]);
  });
  if (errors.length) return json({ error: errors.slice(0, 5).join("\n") + (errors.length > 5 ? "\n…and " + (errors.length - 5) + " more" : "") }, 400);

  const matched = values.filter((r) => canonRow(canon, r)).length;
  const start = canon.log.length + 2;
  const end = start + values.length - 1;
  if (end > 5000) return json({ error: "Not enough room in the Log (5000 rows max)" }, 400);
  await sheets(ctx, "/values/Log!A" + start + ":K" + end + "?valueInputOption=USER_ENTERED", {
    method: "PUT",
    body: JSON.stringify({ values }),
  });
  return json({ ok: true, count: values.length, firstRow: start, matched });
}

function parseRows(list, max) {
  const rows = (Array.isArray(list) ? list : []).map((n) => parseInt(n, 10));
  if (!rows.length || rows.length > 500 || rows.some((r) => !r || r < 2 || r > max)) return null;
  return rows;
}

async function handleDeleteLogBulk(ctx, b) {
  const rows = parseRows(b.rows, 5000);
  if (!rows) return json({ error: "Bad rows" }, 400);
  await sheets(ctx, "/values:batchClear", {
    method: "POST",
    body: JSON.stringify({ ranges: rows.map((r) => "Log!A" + r + ":K" + r) }),
  });
  return json({ ok: true, count: rows.length });
}

async function handleForceBulk(ctx, b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length || items.length > 500) return json({ error: "Bad items" }, 400);
  const data = [];
  for (const it of items) {
    const row = parseInt(it.row, 10);
    const colour = String(it.colour || "");
    if (!row || row < 2 || row > 2000 || (colour && !COLOURS.includes(colour))) return json({ error: "Bad item" }, 400);
    data.push({ range: "Tracker!S" + row, values: [[colour]] });
  }
  await sheets(ctx, "/values:batchUpdate", {
    method: "POST",
    body: JSON.stringify({ valueInputOption: "RAW", data }),
  });
  return json({ ok: true, count: data.length });
}

async function handleSettings(ctx) {
  const data = await sheets(ctx, "/values:batchGet?ranges=" + encodeURIComponent(WEIGHTS_RANGE_A) + "&ranges=" + encodeURIComponent(WEIGHTS_RANGE_B) + "&ranges=" + encodeURIComponent(EXAMS_RANGE));
  const labels = (data.valueRanges[0].values || []).map((r) => r[0] || "");
  const values = (data.valueRanges[1].values || []).map((r) => (r[0] === undefined ? "" : r[0]));
  const weights = labels.map((label, i) => ({ label, value: values[i] === "" ? "" : Number(values[i]) }));
  return json({ weights, exams: parseExams(data.valueRanges[2].values) });
}

async function handleSaveWeights(ctx, b) {
  const values = Array.isArray(b.values) ? b.values : [];
  if (values.length !== WEIGHTS_ROWS) return json({ error: "Expected " + WEIGHTS_ROWS + " values — reload the app and try again" }, 400);
  const nums = values.map((v) => Number(v));
  if (nums.some((n) => !Number.isFinite(n))) return json({ error: "All weights must be numbers" }, 400);
  // Refuse to write if the Guide layout is not the one these 15 values belong to.
  const first = await sheets(ctx, "/values/Guide!A16");
  if (String(((first.values || [[]])[0] || [])[0] || "") !== WEIGHTS_FIRST_LABEL)
    return json({ error: "Your Sheet's Guide tab layout is different from what the app expects, so nothing was saved" }, 409);
  await sheets(ctx, "/values/" + encodeURIComponent(WEIGHTS_RANGE_B) + "?valueInputOption=RAW", {
    method: "PUT",
    body: JSON.stringify({ values: nums.map((n) => [n]) }),
  });
  return json({ ok: true });
}

// Replaces the Exams tab list. An exam that already appears in the Log can't be removed or
// renamed, because those Log rows would stop counting (and fail the Log's dropdown check).
async function handleSaveExams(ctx, b) {
  const list = (Array.isArray(b.exams) ? b.exams : []).map((e) => ({
    name: String((e && e.name) || "").replace(/\s+/g, " ").trim(),
    weight: Number(e && e.weight),
  }));
  if (!list.length) return json({ error: "Keep at least one exam" }, 400);
  if (list.length > 50) return json({ error: "At most 50 exams" }, 400);
  for (const e of list) {
    if (!e.name || e.name.length > 30 || e.name.includes("~")) return json({ error: "Exam names must be 1–30 characters" }, 400);
    if (!Number.isFinite(e.weight) || e.weight < 0) return json({ error: "Weight for “" + e.name + "” must be a number, 0 or more" }, 400);
  }
  const seen = new Set();
  for (const e of list) {
    if (seen.has(e.name.toLowerCase())) return json({ error: "“" + e.name + "” is listed twice" }, 400);
    seen.add(e.name.toLowerCase());
  }
  const used = await sheets(ctx, "/values/Log!E2:E5000");
  const counts = {};
  for (const [x] of used.values || []) if (x) counts[x] = (counts[x] || 0) + 1;
  const missing = Object.keys(counts).filter((x) => !list.some((e) => e.name === x));
  if (missing.length)
    return json({ error: missing.map((x) => "“" + x + "” is used in " + counts[x] + " Log row" + (counts[x] === 1 ? "" : "s")).join(", ") + " — it can't be removed or renamed" }, 409);
  const rows = list.map((e) => [e.name, e.weight]);
  while (rows.length < 50) rows.push(["", ""]);
  await sheets(ctx, "/values/" + encodeURIComponent(EXAMS_RANGE) + "?valueInputOption=RAW", {
    method: "PUT",
    body: JSON.stringify({ values: rows }),
  });
  return json({ ok: true, exams: list });
}

async function handleListProfiles(env) {
  const profiles = await getProfiles(env);
  return json({ names: profiles.map((p) => p.name) });
}

async function handleCreateProfile(env, b) {
  if (String(b.setupKey || "") !== env.APP_PASSWORD) return json({ error: "Wrong setup key" }, 401);
  const name = String(b.name || "").trim();
  const password = String(b.password || "");
  const sheetId = extractSheetId(b.sheet);
  if (!name) return json({ error: "Name is required" }, 400);
  if (!password || password.length < 4) return json({ error: "Password must be at least 4 characters" }, 400);
  if (!sheetId) return json({ error: "Couldn't find a Sheet ID in that URL" }, 400);

  const profiles = await getProfiles(env);
  if (profiles.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    return json({ error: "That name is already taken, pick another" }, 400);
  }

  try {
    await sheetsFor(env, sheetId, "?fields=spreadsheetId");
  } catch (e) {
    return json({ error: "Couldn't open that Sheet. Make sure it's shared with " + env.GOOGLE_CLIENT_EMAIL + " as Editor, and that the URL is correct." }, 400);
  }

  const passHash = await sha256Hex(password);
  profiles.push({ name, sheetId, passHash });
  await saveProfiles(env, profiles);
  return json({ ok: true });
}

async function handleBackupPin(ctx) {
  return json({ ok: true, modifiedTime: await pinLatestRevision(ctx) });
}
// Marks the sheet's newest Google version "keep forever" (covers every tab, GT included). Returns its time.
async function pinLatestRevision(ctx) {
  const list = await drive(ctx, "/revisions?fields=revisions(id,modifiedTime)&pageSize=1000");
  const revisions = list.revisions || [];
  const latest = revisions[revisions.length - 1];
  if (!latest) throw new Error("Couldn't find the current version");
  await drive(ctx, "/revisions/" + latest.id, {
    method: "PATCH",
    body: JSON.stringify({ keepForever: true }),
  });
  return latest.modifiedTime;
}

async function handleServiceAccountEmail(env) {
  return json({ email: env.GOOGLE_CLIENT_EMAIL });
}

async function handleChangePassword(env, profile, b) {
  const newPassword = String(b.newPassword || "");
  if (!newPassword || newPassword.length < 4) return json({ error: "Password must be at least 4 characters" }, 400);
  const profiles = await getProfiles(env);
  const p = profiles.find((p) => p.name === profile.name);
  p.passHash = await sha256Hex(newPassword);
  await saveProfiles(env, profiles);
  return json({ ok: true });
}

// Admin only (checked in the router): list users, reset a user's password, switch the GT feature on or off for a user.
async function handleAdminUsers(env) {
  const profiles = await getProfiles(env);
  return json({ users: profiles.map((p) => ({ name: p.name, gt: !!p.gt, admin: !!p.admin })) });
}
async function handleAdminUser(env, b) {
  const profiles = await getProfiles(env);
  const p = profiles.find((x) => x.name === String(b.targetName || "").trim());
  if (!p) return json({ error: "No profile with that name" }, 404);
  if (b.newPassword !== undefined) {
    const pw = String(b.newPassword || "");
    if (pw.length < 4) return json({ error: "Password must be at least 4 characters" }, 400);
    p.passHash = await sha256Hex(pw);
  }
  if (b.gt !== undefined) p.gt = !!b.gt;
  await saveProfiles(env, profiles);
  return json({ ok: true, gt: !!p.gt });
}
async function handleRenameProfile(env, profile, b) {
  const newName = String(b.newName || "").trim();
  if (!newName) return json({ error: "Name is required" }, 400);
  const profiles = await getProfiles(env);
  if (profiles.some((p) => p.name !== profile.name && p.name.toLowerCase() === newName.toLowerCase())) {
    return json({ error: "That name is already taken, pick another" }, 400);
  }
  const p = profiles.find((p) => p.name === profile.name);
  p.name = newName;
  await saveProfiles(env, profiles);
  return json({ ok: true, name: newName });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/") {
      return new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if (!url.pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });

    try {
      if (url.pathname === "/api/profiles") return await handleListProfiles(env);
      if (url.pathname === "/api/profile/create" && request.method === "POST") return await handleCreateProfile(env, await request.json());
      if (url.pathname === "/api/service-account-email") return await handleServiceAccountEmail(env);

      const profile = await resolveProfile(env, request);
      if (!profile) return json({ error: "Wrong profile or password" }, 401);
      const ctx = { env, sheetId: profile.sheetId, gt: !!profile.gt, admin: !!profile.admin };

      if (url.pathname.startsWith("/api/admin/")) {
        if (!profile.admin) return json({ error: "Admins only" }, 403);
        if (url.pathname === "/api/admin/users") return await handleAdminUsers(env);
        if (url.pathname === "/api/admin/user" && request.method === "POST") return await handleAdminUser(env, await request.json());
        return json({ error: "Not found" }, 404);
      }
      if (url.pathname === "/api/ping") return json({ ok: true });
      if (url.pathname.startsWith("/api/gt/")) {
        if (!ctx.gt) return json({ error: "Not found" }, 404);
        if (url.pathname === "/api/gt/data") return await handleGtData(ctx);
        if (request.method !== "POST") return json({ error: "Not found" }, 404);
        const b = await request.json();
        if (url.pathname === "/api/gt/test") return await handleGtCreateTest(ctx, b);
        if (url.pathname === "/api/gt/q") return await handleGtSaveQuestions(ctx, b);
        if (url.pathname === "/api/gt/test/edit") return await handleGtEditTest(ctx, b);
        if (url.pathname === "/api/gt/test/delete") return await handleGtDeleteTest(ctx, b);
        if (url.pathname === "/api/gt/restore") return await handleGtRestore(ctx, b);
        return json({ error: "Not found" }, 404);
      }
      if (url.pathname === "/api/pyq") return json(PYQ);
      if (url.pathname === "/api/pyq/marks") return await handlePyqMarks(ctx);
      if (url.pathname === "/api/pyq/mark" && request.method === "POST") return await handlePyqMark(ctx, await request.json());
      if (url.pathname === "/api/options") return await handleOptions(ctx);
      if (url.pathname === "/api/tracker") return await handleTracker(ctx);
      if (url.pathname === "/api/log" && request.method === "POST") return await handleLog(ctx, await request.json());
      if (url.pathname === "/api/force" && request.method === "POST") return await handleForce(ctx, await request.json());
      if (url.pathname === "/api/logs") return await handleLogs(ctx);
      if (url.pathname === "/api/log/update" && request.method === "POST") return await handleUpdateLog(ctx, await request.json());
      if (url.pathname === "/api/log/delete" && request.method === "POST") return await handleDeleteLog(ctx, await request.json());
      if (url.pathname === "/api/log/import" && request.method === "POST") return await handleImportLogs(ctx, await request.json());
      if (url.pathname === "/api/log/delete-bulk" && request.method === "POST") return await handleDeleteLogBulk(ctx, await request.json());
      if (url.pathname === "/api/force/group" && request.method === "POST") return await handleForceGroup(ctx, await request.json());
      if (url.pathname === "/api/force/bulk" && request.method === "POST") return await handleForceBulk(ctx, await request.json());
      if (url.pathname === "/api/settings") return await handleSettings(ctx);
      if (url.pathname === "/api/settings/weights" && request.method === "POST") return await handleSaveWeights(ctx, await request.json());
      if (url.pathname === "/api/settings/exams" && request.method === "POST") return await handleSaveExams(ctx, await request.json());
      if (url.pathname === "/api/profile/rename" && request.method === "POST") return await handleRenameProfile(env, profile, await request.json());
      if (url.pathname === "/api/profile/password" && request.method === "POST") return await handleChangePassword(env, profile, await request.json());
      if (url.pathname === "/api/backup/pin" && request.method === "POST") return await handleBackupPin(ctx);
      return json({ error: "Not found" }, 404);
    } catch (e) {
      return json({ error: e.message }, 500);
    }
  },
};
