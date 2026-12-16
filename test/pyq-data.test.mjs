// Run: node --test test/pyq-data.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { buildPyq, PYQ_EXAMS, PYQ_RAW, SECTION_HINTS } from "../src/pyq-data.js";

const ENT_SECTIONS = ["Ear", "Nose and sinuses", "Throat and larynx", "Head and neck tumours"];

test("ten exams, oldest first, AIIMS 2017 to INICET 2026", () => {
  assert.equal(PYQ_EXAMS.length, 10);
  assert.deepEqual(PYQ_EXAMS.map((e) => e.year), [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  assert.equal(PYQ_EXAMS[0].ref, "AIIMS 2017");
  assert.equal(PYQ_EXAMS[9].ref, "INICET 2026");
});

test("ENT: topics per exam match what was read from the screenshots", () => {
  const counts = PYQ_EXAMS.map((e) => PYQ_RAW.ENT[e.ref].length);
  assert.deepEqual(counts, [15, 15, 3, 24, 30, 32, 8, 23, 20, 11]);
  // Marrow's own filter said ENT (15) for AIIMS 2017, and 15 topics were read.
  assert.equal(PYQ_RAW.ENT["AIIMS 2017"].length, 15);
});

test("no topic appears twice in one exam, and every exam index is valid", () => {
  for (const ex of PYQ_EXAMS) {
    const names = PYQ_RAW.ENT[ex.ref].map((r) => r[0].toLowerCase());
    assert.equal(new Set(names).size, names.length, ex.ref);
  }
  const { subjects } = buildPyq();
  for (const t of subjects.ENT) {
    assert.ok(t.e.length >= 1);
    assert.ok(t.e.every((i) => i >= 0 && i < PYQ_EXAMS.length));
    assert.deepEqual(t.e, [...t.e].sort((a, b) => a - b));
  }
});

test("section hints use only the four ENT sections and name real topics", () => {
  const { subjects } = buildPyq();
  const names = new Set(subjects.ENT.map((t) => t.t));
  for (const [topic, sec] of Object.entries(SECTION_HINTS.ENT)) {
    assert.ok(names.has(topic), "hint for unknown topic: " + topic);
    assert.ok(ENT_SECTIONS.includes(sec), topic + " -> " + sec);
  }
});

test("a topic asked in several years lists them all", () => {
  const trauma = buildPyq().subjects.ENT.find((t) => t.t.startsWith("Trauma Management"));
  assert.deepEqual(trauma.e.map((i) => PYQ_EXAMS[i].year), [2017, 2018, 2020, 2021, 2022, 2024, 2026]);
});
