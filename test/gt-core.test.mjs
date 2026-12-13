// Run: node --test test/
import test from "node:test";
import assert from "node:assert/strict";
import { testMetrics, validateQuestion, subjectBreakdown, fixLists, trendPoints, makeDemo, buildSummary, subjectAnalysis } from "../src/gt-core.js";

const q = (result, confidence, tag, extra = {}) => ({ test_id: "t", q_no: 1, subject: "Anatomy", topic: "x", result, confidence, tag, subtag: "", note: "", ...extra });

test("marks, recoverable marks and projection", () => {
  const rows = [
    q("Correct", "Sure", "C-Sure"), q("Correct", "Sure", "C-Sure"), q("Correct", "Guess", "C-Guess"),
    q("Wrong", "Sure", "W-Notes", { subtag: "recognition" }), q("Wrong", "50-50", "W-5050"), q("Wrong", "Guess", "W-Silly"),
    q("Wrong", "Sure", "W-Gap"), q("Wrong", "Sure", "W-Never"), q("Skipped", "", "S-Could"),
  ];
  const m = testMetrics(rows, 9);
  assert.equal(m.correct, 3);
  assert.equal(m.wrong, 5);
  assert.equal(m.marks, 4 * 3 - 5);
  assert.equal(m.recoverableMarks, 3 * 5);
  assert.equal(m.unrecoverable, 2);
  assert.equal(m.projected, m.marks + 15);
});

test("sure accuracy and guess yield use the right denominators", () => {
  const rows = [
    q("Correct", "Sure", "C-Sure"), q("Correct", "Sure", "C-Sure"), q("Wrong", "Sure", "W-Gap"), // sure: 2 of 3
    q("Correct", "Guess", "C-Guess"), q("Wrong", "50-50", "W-5050"), q("Wrong", "Guess", "W-Silly"), q("Wrong", "Guess", "W-Gap"), // guess: 1 of 4
    q("Skipped", "Guess", "S-Could"), // skipped is not counted
  ];
  const m = testMetrics(rows, 8);
  assert.equal(m.sureMarked, 3);
  assert.ok(Math.abs(m.sureAccuracy - 2 / 3) < 1e-9);
  assert.equal(m.guessMarked, 4);
  assert.equal(m.guessYield, 0.25);
});

test("empty test gives null ratios, not NaN", () => {
  const m = testMetrics([], 50);
  assert.equal(m.sureAccuracy, null);
  assert.equal(m.guessYield, null);
  assert.equal(m.marks, 0);
});

test("tag rules", () => {
  assert.equal(validateQuestion(q("Correct", "Sure", "C-Sure")), "");
  assert.match(validateQuestion(q("Correct", "Sure", "W-Gap")), /does not match/);
  assert.match(validateQuestion(q("Wrong", "Sure", "W-Notes")), /needs a subtag/);
  assert.equal(validateQuestion(q("Wrong", "Sure", "W-Notes", { subtag: "vocabulary" })), "");
  assert.match(validateQuestion(q("Wrong", "Sure", "W-Silly", { subtag: "vocabulary" })), /only for W-Notes/);
  assert.equal(validateQuestion(q("Wrong", "", "")), ""); // wrong, tag still to be chosen
  assert.match(validateQuestion(q("", "", "C-Sure")), /needs a result/);
});

test("subject breakdown sorts worst first", () => {
  const rows = [
    q("Wrong", "Sure", "W-Gap", { subject: "A" }),
    q("Wrong", "Sure", "W-Notes", { subject: "B", subtag: "recognition" }), q("Wrong", "Sure", "W-Silly", { subject: "B" }), q("Wrong", "Sure", "W-Gap", { subject: "B" }),
    q("Correct", "Sure", "C-Sure", { subject: "C" }),
  ];
  const s = subjectBreakdown(rows);
  assert.deepEqual(s.map((x) => x.subject), ["B", "A"]);
  assert.deepEqual(s[0], { subject: "B", wrong: 3, recoverable: 2 });
});

test("fix list holds Notes and 5050; gap and never are log only; filters work", () => {
  const rows = [
    q("Wrong", "Sure", "W-Notes", { subtag: "recognition", subject: "A" }), q("Wrong", "Sure", "W-Notes", { subtag: "vocabulary", subject: "B" }),
    q("Wrong", "50-50", "W-5050", { subject: "A" }), q("Wrong", "Sure", "W-Gap", { subject: "A" }), q("Wrong", "Sure", "W-Never", { subject: "B" }),
  ];
  const all = fixLists(rows);
  assert.equal(all.fix.length, 3);
  assert.equal(all.log.length, 2);
  assert.equal(fixLists(rows, { subject: "A" }).fix.length, 2);
  assert.equal(fixLists(rows, { subtag: "vocabulary" }).fix.length, 1);
});

test("trend is oldest first and tag shares are % of the test", () => {
  const tests = [{ id: "b", name: "B", date: "2026-02-01", total: 4 }, { id: "a", name: "A", date: "2026-01-01", total: 4 }];
  const by = { a: [q("Wrong", "Sure", "W-Silly"), q("Correct", "Sure", "C-Sure")], b: [] };
  const t = trendPoints(tests, by);
  assert.deepEqual(t.map((x) => x.id), ["a", "b"]);
  assert.equal(t[0].silly, 25);
});

test("demo data is valid and summarises", () => {
  const d = makeDemo(3, 50);
  assert.equal(d.questions.length, 150);
  for (const row of d.questions) assert.equal(validateQuestion(row), "", JSON.stringify(row));
  const s = buildSummary(d.tests, d.questions);
  assert.equal(s.trend.length, 3);
  assert.ok(s.perTest[d.tests[0].id].marks !== undefined);
});

const q_ = (id) => mini(id, 1, "PSM", "Correct");
const mini = (test_id, q_no, subject, result, tag = "", confidence = "", topic = "") => ({ test_id, q_no, subject, topic, result, confidence, tag, subtag: "" });

test("conclusions: per type, compared with the earlier test of the same type", () => {
  const tests = [
    { id: "a", name: "Daily 1", date: "2026-01-01", type: "daily test", total: 2 },
    { id: "b", name: "GT 1", date: "2026-01-02", type: "GT", total: 2 },
    { id: "c", name: "Daily 2", date: "2026-01-03", type: "daily test", total: 2 },
  ];
  const s = buildSummary(tests, [mini("a", 1, "PSM", "Wrong", "W-Silly"), mini("a", 2, "PSM", "Wrong", "W-Silly"), mini("c", 1, "PSM", "Correct"), mini("c", 2, "PSM", "Wrong", "W-Gap")]);
  assert.ok(s.perTest.c.conclusions.some((l) => l.includes("Daily 1") && l.includes("better")));
  assert.ok(s.perTest.a.conclusions.some((l) => l.startsWith("Biggest leak: W-Silly (2)")));
  assert.deepEqual(s.perTest.b.conclusions, []);
  assert.deepEqual(s.byType.GT.conclusions, []);
  assert.equal(s.byType["daily test"].trend.length, 2);
  assert.ok(s.byType["daily test"].conclusions[0].includes("Improving"));
  const all = buildSummary([...tests, { id: "d", name: "GT 2", date: "2026-01-04", type: "GT", total: 1 }], [q_("a"), q_("d")]).byType.all.conclusions;
  assert.ok(all[0].includes("different types"));
});

test("conclusions: subjects with few questions are not judged", () => {
  const rows = [mini("a", 1, "ENT", "Wrong", "W-Gap", "", "Vertigo"), mini("a", 2, "ENT", "Wrong", "W-Gap", "", "Vertigo")];
  for (let i = 3; i <= 8; i++) rows.push(mini("a", i, "OBG", "Correct"));
  const [ent, obg] = subjectAnalysis(rows);
  assert.ok(ent.conclusions[0].includes("Too few"));
  assert.ok(ent.conclusions.some((l) => l.includes("Vertigo (2)")));
  assert.equal(obg.conclusions[0], "Strong: 6 of 6 right (100%).");
});
