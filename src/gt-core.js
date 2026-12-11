// GT Tracker core: constants, validation, metrics and demo data.
// Plain functions with no I/O, so the Worker, the seed script and the tests all share them.

export const GT_TESTS_TAB = "GT Tests";
export const GT_Q_TAB = "GT Questions";
export const GT_TEST_HEADER = ["Test id", "Name", "Date", "Type", "Total questions", "Notes"];
export const GT_Q_HEADER = ["Test id", "Q no", "Subject", "Topic", "Result", "Confidence", "Tag", "Subtag", "Note"];

export const TEST_TYPES = ["GT", "daily test", "subject test"];
export const RESULTS = ["Correct", "Wrong", "Skipped"];
export const CONFIDENCE = ["Sure", "Guess", "50-50"];
export const SUBTAGS = ["recognition", "vocabulary", "missing stem data"];
export const TAGS_BY_RESULT = {
  Correct: ["C-Sure", "C-Guess"],
  Wrong: ["W-Notes", "W-Silly", "W-5050", "W-Gap", "W-Never"],
  Skipped: ["S-Could", "S-Couldn't"],
};
export const ALL_TAGS = [].concat(TAGS_BY_RESULT.Correct, TAGS_BY_RESULT.Wrong, TAGS_BY_RESULT.Skipped);
export const RECOVERABLE_TAGS = ["W-Notes", "W-Silly", "W-5050"];
export const UNRECOVERABLE_TAGS = ["W-Gap", "W-Never"];
export const MAX_QUESTIONS = 300;

// A Correct answer's tag follows from its confidence: Sure -> C-Sure, anything else -> C-Guess.
export const correctTag = (confidence) => (confidence === "Sure" ? "C-Sure" : "C-Guess");

// Returns an error string, or "" when the question row is valid. Blank result/tag is allowed
// (a question that is not entered yet, or a wrong/skipped one still waiting for its tag).
export function validateQuestion(q) {
  const { result = "", confidence = "", tag = "", subtag = "" } = q;
  if (result && !RESULTS.includes(result)) return "Bad result";
  if (confidence && !CONFIDENCE.includes(confidence)) return "Bad confidence";
  if (tag) {
    if (!result) return "Tag needs a result";
    if (!TAGS_BY_RESULT[result].includes(tag)) return "Tag " + tag + " does not match " + result;
  }
  if (subtag && !SUBTAGS.includes(subtag)) return "Bad subtag";
  if (tag === "W-Notes" && !subtag) return "W-Notes needs a subtag (recognition, vocabulary or missing stem data)";
  if (subtag && tag !== "W-Notes") return "Subtag is only for W-Notes";
  return "";
}

const ratio = (a, b) => (b > 0 ? a / b : null);

// All the numbers for one test. `questions` are that test's rows; `total` is the planned count.
export function testMetrics(questions, total) {
  const n = total || questions.length;
  const tagCounts = Object.fromEntries(ALL_TAGS.map((t) => [t, 0]));
  let correct = 0, wrong = 0, skipped = 0, entered = 0;
  let sureMarked = 0, sureCorrect = 0, guessMarked = 0, guessCorrect = 0, untagged = 0;
  for (const q of questions) {
    if (!q.result) continue;
    entered++;
    if (q.result === "Correct") correct++;
    else if (q.result === "Wrong") wrong++;
    else if (q.result === "Skipped") skipped++;
    if (q.tag && q.tag in tagCounts) tagCounts[q.tag]++;
    else untagged++;
    // Confidence only means something for questions I attempted.
    if (q.result === "Skipped") continue;
    if (q.confidence === "Sure") { sureMarked++; if (q.result === "Correct") sureCorrect++; }
    if (q.confidence === "Guess" || q.confidence === "50-50") { guessMarked++; if (q.result === "Correct") guessCorrect++; }
  }
  const recoverableCount = RECOVERABLE_TAGS.reduce((s, t) => s + tagCounts[t], 0);
  const unrecoverable = UNRECOVERABLE_TAGS.reduce((s, t) => s + tagCounts[t], 0);
  const marks = 4 * correct - wrong;
  const recoverableMarks = recoverableCount * 5; // a flipped wrong answer is +4 and removes the -1
  return {
    total: n, entered, untagged, correct, wrong, skipped, tagCounts,
    sureAccuracy: ratio(sureCorrect, sureMarked), sureMarked,
    guessYield: ratio(guessCorrect, guessMarked), guessMarked,
    recoverableCount, recoverableMarks, unrecoverable,
    marks, projected: marks + recoverableMarks,
  };
}

const pct = (count, total) => (total > 0 ? (100 * count) / total : null);

// One point per test (oldest first) for the trend chart. Tag shares are % of the test's questions.
export function trendPoints(tests, questionsByTest) {
  return tests.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id))).map((t) => {
    const m = testMetrics(questionsByTest[t.id] || [], t.total);
    const tc = m.tagCounts;
    return {
      id: t.id, name: t.name, date: t.date,
      notes: pct(tc["W-Notes"], m.total), silly: pct(tc["W-Silly"], m.total),
      fifty: pct(tc["W-5050"], m.total), gap: pct(tc["W-Gap"], m.total),
      sureAccuracy: m.sureAccuracy === null ? null : 100 * m.sureAccuracy,
      guessYield: m.guessYield === null ? null : 100 * m.guessYield,
    };
  });
}

// Wrong and recoverable counts per subject across all tests, worst (most wrong) first.
export function subjectBreakdown(questions) {
  const by = {};
  for (const q of questions) {
    if (q.result !== "Wrong") continue;
    const s = q.subject || "(no subject)";
    const e = (by[s] = by[s] || { subject: s, wrong: 0, recoverable: 0 });
    e.wrong++;
    if (RECOVERABLE_TAGS.includes(q.tag)) e.recoverable++;
  }
  return Object.values(by).sort((a, b) => b.wrong - a.wrong || b.recoverable - a.recoverable || a.subject.localeCompare(b.subject));
}

// Deep-dive list (W-Notes and W-5050) and log-only list (W-Gap and W-Never), with optional filters.
export function fixLists(questions, { subject = "", subtag = "" } = {}) {
  const ok = (q) => (!subject || q.subject === subject) && (!subtag || q.subtag === subtag);
  return {
    fix: questions.filter((q) => (q.tag === "W-Notes" || q.tag === "W-5050") && ok(q)),
    log: questions.filter((q) => (q.tag === "W-Gap" || q.tag === "W-Never") && ok(q)),
  };
}

// Everything the dashboard screens need, in one object.
export function buildSummary(tests, questions) {
  const byTest = {};
  for (const q of questions) (byTest[q.test_id] = byTest[q.test_id] || []).push(q);
  const perTest = {};
  for (const t of tests) perTest[t.id] = testMetrics(byTest[t.id] || [], t.total);
  return { perTest, trend: trendPoints(tests, byTest), subjects: subjectBreakdown(questions) };
}

// ---- demo data (used by scripts/gt-seed.mjs) ----

export const DEMO_PREFIX = "DEMO ";

// Small deterministic random generator, so the demo is the same every run.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const DEMO_SUBJECTS = ["Anatomy", "Physiology", "Biochemistry", "Pathology", "Pharmacology", "Microbiology", "Medicine", "Surgery", "OBG", "Pediatrics", "PSM"];
const DEMO_TOPICS = ["Brachial plexus", "Renal handling", "Glycogen storage", "Inflammation", "Antibiotics", "Staph aureus", "Heart failure", "Hernia", "Pre-eclampsia", "Milestones", "Screening"];

export function makeDemo(count = 5, total = 200) {
  const rand = rng(42);
  const tests = [], questions = [];
  for (let i = 0; i < count; i++) {
    const id = "demo" + (i + 1);
    const date = new Date(Date.UTC(2026, 8, 6 + i * 14)).toISOString().slice(0, 10);
    tests.push({ id, name: DEMO_PREFIX + "GT " + (i + 1), date, type: "GT", total, notes: "Demo data" });
    const skill = 0.55 + i * 0.06; // gets better with each test
    for (let q = 1; q <= total; q++) {
      const si = Math.floor(rand() * DEMO_SUBJECTS.length);
      const row = { test_id: id, q_no: q, subject: DEMO_SUBJECTS[si], topic: DEMO_TOPICS[si], result: "", confidence: "", tag: "", subtag: "", note: "" };
      const r = rand();
      if (r < 0.05) { row.result = "Skipped"; row.tag = rand() < 0.5 ? "S-Could" : "S-Couldn't"; }
      else if (r < skill) { row.result = "Correct"; row.confidence = rand() < 0.8 ? "Sure" : "Guess"; row.tag = correctTag(row.confidence); }
      else {
        row.result = "Wrong";
        const w = rand();
        row.confidence = w < 0.45 ? "Sure" : w < 0.7 ? "Guess" : "50-50";
        const k = rand();
        if (k < 0.3) { row.tag = "W-Notes"; row.subtag = SUBTAGS[Math.floor(rand() * 3)]; row.note = "Seen in notes, twisted"; }
        else if (k < 0.45) { row.tag = "W-Silly"; row.note = "Misread the stem"; }
        else if (k < 0.65) { row.tag = "W-5050"; row.note = "Narrowed to two"; }
        else if (k < 0.9) row.tag = "W-Gap";
        else row.tag = "W-Never";
      }
      questions.push(row);
    }
  }
  return { tests, questions };
}
