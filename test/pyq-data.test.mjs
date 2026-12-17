// Run: node --test test/pyq-data.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { buildPyq, PYQ_EXAMS, PYQ_RAW, PYQ_RAW_HAND, SECTION_HINTS } from "../src/pyq-data.js";

const SECTIONS = {
  ENT: ["Ear", "Nose and sinuses", "Throat and larynx", "Head and neck tumours"],
  Microbiology: ["General microbiology", "Immunology", "Bacteriology", "Virology", "Mycology", "Parasitology", "Applied microbiology"],
  Anatomy: ["General anatomy", "Upper limb", "Lower limb", "Thorax", "Abdomen", "Pelvis", "Head and neck", "Neuroanatomy", "Embryology", "Histology", "Genetics"],
};

test("19 exams: INI-CET first (AIIMS 2017 to INICET 2026), then NEET PG 2018 to 2026", () => {
  assert.equal(PYQ_EXAMS.length, 19);
  const ini = PYQ_EXAMS.filter((e) => e.exam === "INI-CET"), neet = PYQ_EXAMS.filter((e) => e.exam === "NEET");
  assert.deepEqual(ini.map((e) => e.year), [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  assert.deepEqual(neet.map((e) => e.year), [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  assert.equal(PYQ_EXAMS[0].ref, "AIIMS 2017");
  assert.equal(PYQ_EXAMS[9].ref, "INICET 2026");
  assert.equal(PYQ_EXAMS[10].ref, "NEET PG 2018");
  assert.ok(PYQ_EXAMS.every((e, i, all) => i === 0 || e.exam !== all[i - 1].exam || e.year > all[i - 1].year), "oldest first inside each exam");
});

test("ENT: topics per exam match what was read from the screenshots", () => {
  const counts = PYQ_EXAMS.map((e) => PYQ_RAW_HAND.ENT[e.ref].length);
  assert.deepEqual(counts.slice(0, 10), [15, 15, 3, 24, 30, 32, 8, 23, 20, 11]);
  assert.deepEqual(counts.slice(10), [15, 16, 16, 8, 15, 9, 19, 15, 4]);
  // Marrow's own filter said ENT (15) for AIIMS 2017, and 15 topics were read.
  assert.equal(PYQ_RAW_HAND.ENT["AIIMS 2017"].length, 15);
});

test("Microbiology: topics per exam match what was read from the screenshots", () => {
  const counts = PYQ_EXAMS.map((e) => (PYQ_RAW_HAND.Microbiology[e.ref] || []).length);
  assert.deepEqual(counts.slice(0, 10), [49, 57, 37, 62, 65, 77, 24, 34, 50, 27]);
  assert.deepEqual(counts.slice(10), [37, 46, 44, 41, 21, 29, 37, 15, 21]);
  // Marrow's own filter said Microbiology (49) for AIIMS 2017 and (44) for NEET PG 2020, and the same number of topics were read.
  assert.equal(PYQ_RAW_HAND.Microbiology["AIIMS 2017"].length, 49);
  assert.equal(PYQ_RAW_HAND.Microbiology["NEET PG 2020"].length, 44);
});

test("Anatomy: topics per exam match what was read from the screenshots", () => {
  const counts = PYQ_EXAMS.map((e) => (PYQ_RAW_HAND.Anatomy[e.ref] || []).length);
  // INICET 2022 (69) was completed from the app itself: the first screenshot stopped at "Spinal Cord Tracts" and the app said 69 questions.
  assert.deepEqual(counts.slice(0, 10), [44, 50, 30, 49, 56, 69, 20, 36, 45, 27]);
  assert.deepEqual(counts.slice(10), [36, 39, 44, 25, 21, 19, 38, 20, 20]);
  // Marrow's own filter said Anatomy (44) for AIIMS 2017 and (44) for NEET PG 2020, and the same number of topics were read.
  assert.equal(PYQ_RAW_HAND.Anatomy["AIIMS 2017"].length, 44);
  assert.equal(PYQ_RAW_HAND.Anatomy["NEET PG 2020"].length, 44);
});

test("no topic appears twice in one exam, and every exam index is valid", () => {
  const { subjects } = buildPyq();
  for (const subject of Object.keys(PYQ_RAW)) {
    for (const ex of PYQ_EXAMS) {
      const names = (PYQ_RAW[subject][ex.ref] || []).map((r) => r[0].toLowerCase());
      assert.equal(new Set(names).size, names.length, subject + " " + ex.ref);
    }
    for (const t of subjects[subject]) {
      assert.ok(t.e.length >= 1);
      assert.ok(t.e.every((i) => i >= 0 && i < PYQ_EXAMS.length));
      assert.deepEqual(t.e, [...t.e].sort((a, b) => a - b));
    }
  }
});

test("one spelling per topic: names that differ only in spaces or capitals are the same topic", () => {
  for (const [subject, list] of Object.entries(buildPyq().subjects)) {
    const seen = new Map();
    for (const t of list) {
      const key = t.t.toLowerCase().replace(/[\s]+/g, "");
      assert.ok(!seen.has(key), subject + ": '" + t.t + "' and '" + seen.get(key) + "'");
      seen.set(key, t.t);
    }
  }
});

test("section hints name real topics and use only that subject's sections", () => {
  for (const [subject, hints] of Object.entries(SECTION_HINTS)) {
    const names = new Set(Object.values(PYQ_RAW_HAND[subject]).flat().map((r) => r[0]));   // hints belong to the hand-typed lists
    for (const [topic, sec] of Object.entries(hints)) {
      assert.ok(names.has(topic), subject + ": hint for unknown topic: " + topic);
      assert.ok(SECTIONS[subject].includes(sec), subject + ": " + topic + " -> " + sec);
    }
  }
});

test("a topic asked in several years lists them all", () => {
  const trauma = buildPyq().subjects.ENT.find((t) => t.t.startsWith("Trauma Management"));
  assert.deepEqual(trauma.e.map((i) => PYQ_EXAMS[i].ref), ["AIIMS 2017", "AIIMS 2018", "INICET 2020", "INICET 2021", "INICET 2022", "INICET 2024", "INICET 2026", "NEET PG 2022"]);
});
