#!/usr/bin/env python3
"""
Marrow "Schema" scraper for the Android app.

Collects the PYQ topic list (topic name + the count Marrow shows in brackets) for every
subject x exam, in the same shape as RAW in src/pyq-data.js.

How it works (no LLM, no screenshots in the normal path):
  * talks to the phone with plain ADB: `uiautomator dump`, `input tap`, `input swipe`
  * topic rows and filter options are real text in the dump, so they are read as text
  * filters are chosen by their text ("AIIMS 2017 (372)", "Ophthalmology (29)")
  * if a list ever comes back with no text at all, it falls back to `adb exec-out screencap -p`
    (one image per scroll, stop when the image stops changing) and marks the combination

Output:  data/marrow_raw/<Subject>/<ExamRef>.json  ->  [[topic, count], ...]
         data/marrow_raw/_run.jsonl       one line per combination (timing, counts, status)
         data/marrow_raw/_failures.log    what went wrong, and where
Resume:  a combination that already has its JSON file is skipped (use --force to redo it).

Usage:
  python3 scripts/marrow_schema_scraper.py --list-subjects
  python3 scripts/marrow_schema_scraper.py --subjects Ophthalmology          # one subject, every exam
  python3 scripts/marrow_schema_scraper.py --subjects Ophthalmology --exams "AIIMS 2017,INICET 2025"
  python3 scripts/marrow_schema_scraper.py                                   # everything except ENT

Works on a phone or a tablet of any screen size. Before you start: the device on USB with debugging on, Marrow open on the Schema screen (the screen with the
filter button at the top right). Keep the phone awake and unlocked. Do not touch it while it runs.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VYSOR_ADB = "/Applications/Vysor.app/Contents/Resources/app/native/darwin/adb"
MARROW_PKG = "com.marrow"

ENTRY = re.compile(r"^(.*?)\s*\((\d+)(?:\s*/\s*(\d+))?\)\s*(?:\|\s*\d+%\s*)?$")   # "Topic (12)", "Topic (1/4)", "Topic (13/13) | 77%"
LETTER = re.compile(r"^[A-Z]$")


# ----------------------------------------------------------------------------- config from the app's own data file
def read_exam_refs():
    src = open(os.path.join(ROOT, "src", "pyq-data.js"), encoding="utf8").read()
    block = src[src.index("export const PYQ_EXAMS"):src.index("];", src.index("export const PYQ_EXAMS"))]
    return re.findall(r'ref:\s*"([^"]+)"', block)


def read_aliases():
    src = open(os.path.join(ROOT, "src", "pyq-data.js"), encoding="utf8").read()
    m = re.search(r"export const SUBJECT_ALIASES = \{(.*?)\};", src, re.S)
    out = {}
    for k1, k2, v in re.findall(r'(?:"([^"]+)"|(\w+)):\s*"([^"]+)"', m.group(1) if m else ""):
        out[k1 or k2] = v
    return out


# ----------------------------------------------------------------------------- adb
class Phone:
    def __init__(self, adb=None, serial=None):
        self.adb = adb or os.environ.get("ADB") or shutil.which("adb") or (VYSOR_ADB if os.path.exists(VYSOR_ADB) else None)
        if not self.adb:
            sys.exit("adb not found. Install Android platform-tools, or set ADB=/path/to/adb.")
        self.serial = serial or os.environ.get("ANDROID_SERIAL") or self._only_device()
        self.dumps = 0
        self.W, self.H = self._screen_size()
        self.funnel = None          # centre of the filter button, found on the first list dump
        # scrolling areas; replaced by the real bounds as soon as a dump shows them
        self.panel_box = [int(0.1 * self.W), int(0.1 * self.H), self.W, int(0.92 * self.H)]
        self.list_box = [0, int(0.16 * self.H), self.W, int(0.95 * self.H)]

    def _only_device(self):
        out = subprocess.run([self.adb, "devices"], capture_output=True, text=True, timeout=30).stdout
        devs = [l.split()[0] for l in out.splitlines()[1:] if l.strip().endswith("device")]
        if len(devs) != 1:
            sys.exit("Expected exactly one device, found %d. Pass --serial." % len(devs))
        return devs[0]

    def _screen_size(self):
        out = subprocess.run([self.adb, "-s", self.serial, "shell", "wm", "size"], capture_output=True, text=True, timeout=30).stdout
        m = re.findall(r"(\d+)x(\d+)", out)
        if not m:
            sys.exit("Could not read the screen size from the device.")
        return int(m[-1][0]), int(m[-1][1])         # the last one is the override size when there is one

    def run(self, *args, out=False, timeout=60):
        r = subprocess.run([self.adb, "-s", self.serial, *args], capture_output=True, timeout=timeout)
        return r.stdout if out else r.stdout.decode("utf8", "replace")

    def foreground(self):
        return self.run("shell", "dumpsys window | grep mCurrentFocus")

    def tap(self, x, y):
        self.run("shell", "input", "tap", str(int(x)), str(int(y)))

    def swipe(self, x1, y1, x2, y2, ms=300):
        self.run("shell", "input", "swipe", *[str(int(v)) for v in (x1, y1, x2, y2, ms)])

    def screencap(self, path):
        data = self.run("exec-out", "screencap", "-p", out=True, timeout=60)
        open(path, "wb").write(data)
        return hashlib.md5(data).hexdigest()

    def dump(self):
        """The screen as a list of nodes: dicts with text, bounds [x1,y1,x2,y2], scrollable."""
        for attempt in range(4):
            raw = self.run("exec-out", "uiautomator", "dump", "/dev/tty", out=True)
            i = raw.find(b"<?xml")
            if i >= 0:
                j = raw.find(b"</hierarchy>")
                try:
                    root = ET.fromstring(raw[i:j + len(b"</hierarchy>")])
                    self.dumps += 1
                    return [{"text": (n.get("text") or n.get("content-desc") or "").strip(),
                             "b": [int(v) for v in re.findall(r"\d+", n.get("bounds") or "0,0,0,0")],
                             "scrollable": n.get("scrollable") == "true", "cls": n.get("class") or ""}
                            for n in root.iter("node")]
                except ET.ParseError:
                    pass
            time.sleep(0.8)
        raise RuntimeError("uiautomator dump failed 4 times")


def scroll_box(nodes, inside=None):
    """Bounds of the biggest scrolling container (optionally the one inside `inside`)."""
    best = None
    for n in nodes:
        if n["scrollable"]:
            b = n["b"]
            if inside and not (b[0] >= inside[0] - 5 and b[2] <= inside[2] + 5):
                continue
            if best is None or (b[2] - b[0]) * (b[3] - b[1]) > (best[2] - best[0]) * (best[3] - best[1]):
                best = b
    return best


def swipe_in(ph, box, frac, forward=True, ms=800, fx=0.5):
    """Swipe inside `box`: forward scrolls the content up by `frac` of the box height."""
    x = int(box[0] + fx * (box[2] - box[0]))
    h = box[3] - box[1]
    top, bot = int(box[1] + 0.08 * h), int(box[3] - 0.08 * h)
    if forward:
        y1 = bot; y2 = int(bot - frac * h)
    else:
        y1 = top; y2 = int(top + frac * h)
    ph.swipe(x, y1, x, y2, ms)


def centre(b):
    return (b[0] + b[2]) // 2, (b[1] + b[3]) // 2


def clean_name(s):
    return re.sub(r"\s+", " ", s).strip()


# ----------------------------------------------------------------------------- screens
def on_list(nodes):
    return any(n["text"] == "IMPORTANT TOPICS" for n in nodes)


def on_panel(nodes):
    return any(n["text"] == "APPLY" for n in nodes)


def filter_button(nodes):
    """The top-right icon button of the Schema screen (the funnel)."""
    btns = [n for n in nodes if n["cls"].endswith("Button") and n["b"][1] < 400]
    return max(btns, key=lambda n: n["b"][0]) if btns else None


def open_panel_fast(ph):
    """Tap the funnel without looking first (its position is the same every time). The next panel step dumps and checks."""
    if ph.funnel is None:
        return open_panel(ph)
    ph.tap(*ph.funnel)
    time.sleep(0.8)


def open_panel(ph):
    for attempt in range(3):
        nodes = ph.dump()
        if on_panel(nodes):
            ph.panel_box = scroll_box(nodes) or ph.panel_box
            return nodes
        fb = filter_button(nodes)
        if not fb:
            raise RuntimeError("Filter button not found. Is Marrow open on the Schema screen?")
        ph.funnel = centre(fb["b"])
        ph.list_box = scroll_box(nodes) or ph.list_box
        ph.tap(*ph.funnel)
        time.sleep(0.9)
        nodes = ph.dump()
        if on_panel(nodes):
            ph.panel_box = scroll_box(nodes) or ph.panel_box
            return nodes
    raise RuntimeError("Could not open the filter panel")


def option_rows(nodes):
    """Filter options visible in the panel: [(name, count, bounds)]."""
    box = scroll_box(nodes) or [0, 0, 10 ** 6, 10 ** 6]
    rows = []
    for n in nodes:
        m = ENTRY.match(n["text"])
        b = n["b"]
        if m and b[0] >= box[0] and b[2] <= box[2] + 5 and b[1] >= box[1] and b[3] <= box[3] + 5:
            rows.append((clean_name(m.group(1)), int(m.group(2)), b))
    return rows


def panel_scroll(ph, forward=True):
    """One gentle page in the panel: about 45% of its height, slowly, so the list does not fling past rows."""
    swipe_in(ph, ph.panel_box, 0.45, forward, 800)
    time.sleep(0.5)


def panel_to_top(ph):
    for _ in range(4):
        swipe_in(ph, ph.panel_box, 0.8, False, 150)
        time.sleep(0.25)


def panel_pick(ph, name, max_pages=8, pre_swipes=0, order=None):
    """Scroll the panel and tap the option whose name is exactly `name`. Returns its count, or None.
    pre_swipes: scroll that many pages down before the first look (subjects sit two pages down)."""
    panel_to_top(ph)
    for _ in range(pre_swipes):
        panel_scroll(ph, True)
    last = None
    for _ in range(max_pages):
        rows = option_rows(ph.dump())
        for nm, cnt, b in rows:
            if nm == name:
                ph.tap(*centre(b))
                time.sleep(0.4)
                return cnt
        sig = tuple(r[0] for r in rows)
        if sig == last:
            return None
        last = sig
        back = False
        if order and name in order:                       # we know the order of the options: go the right way
            vis = [order.index(r[0]) for r in rows if r[0] in order]
            back = bool(vis) and order.index(name) < min(vis)
        panel_scroll(ph, not back)
    return None


def panel_subjects(ph, exam_refs):
    """Every subject name in the panel (scrolls it), with the counts for the exam that is selected now."""
    panel_to_top(ph)
    seen, last = {}, None
    skip = set(exam_refs) | {"All"}
    for _ in range(10):
        rows = option_rows(ph.dump())
        for nm, cnt, _ in rows:
            if nm not in skip:
                seen.setdefault(nm, cnt)
        sig = tuple(r[0] for r in rows)
        if sig == last:
            break
        last = sig
        panel_scroll(ph, True)
    return seen


def apply_filters(ph):
    nodes = ph.dump()
    btn = next((n for n in nodes if n["text"] == "APPLY"), None)
    if not btn:
        raise RuntimeError("APPLY button not found")
    ph.tap(*centre(btn["b"]))
    for _ in range(8):
        time.sleep(0.6)
        nodes = ph.dump()
        if on_list(nodes) and not on_panel(nodes):
            ph.list_box = scroll_box(nodes) or ph.list_box
            return nodes
    raise RuntimeError("List did not come back after APPLY")


def list_topics(nodes, W=1080):
    """Topic rows visible on the list screen: [(name, count)]. Ignores letter headers and the A-Z strip."""
    sc = [n for n in nodes if n["scrollable"]]
    if sc:
        top, bottom = sc[0]["b"][1], sc[0]["b"][3]
    else:
        # No scroll box in this dump. Do not guess a fixed top: the first row sits just under the
        # "Sort by" bar and a fixed 369 hid it (the first topic was lost on many lists).
        bars = [n["b"][3] for n in nodes if n["text"].startswith(("Sort by", "Default (A-Z)")) or n["text"] == "IMPORTANT TOPICS"]
        top, bottom = (max(bars) + 5 if bars else 250), 10 ** 5   # no fixed bottom either: it hid the last row (e.g. Vagus Nerve at y=2360)
    out = []
    for n in nodes:
        m = ENTRY.match(n["text"])
        if m and n["b"][0] < 0.28 * W and top <= n["b"][1] and n["b"][3] <= bottom + 5:
            out.append((clean_name(m.group(1)), int(m.group(3) or m.group(2))))
    return out


def scrape_list(ph, first_nodes, expected=None):
    """Read the list from the top (the dump taken right after APPLY), scrolling to the end.
    Stops when `expected` topics are in hand, or when scrolling no longer moves the list."""
    topics, seen, prev_visible, passes = [], set(), None, 0
    nodes = first_nodes
    while passes < 80:
        passes += 1
        vis = list_topics(nodes, ph.W)
        names = [v[0] for v in vis]
        for name, cnt in vis:
            if name not in seen:
                seen.add(name)
                topics.append([name, cnt])
        if expected is not None and len(topics) >= expected:
            break
        if prev_visible is not None:
            if names == prev_visible:                   # nothing moved: the end of the list
                break
            if names and prev_visible and not (set(names) & set(prev_visible)):
                # the scroll jumped past some rows: go back half a page and look again
                swipe_in(ph, ph.list_box, 0.3, False, 300)
                time.sleep(0.4)
                for name, cnt in list_topics(ph.dump(), ph.W):
                    if name not in seen:
                        seen.add(name)
                        topics.append([name, cnt])
        prev_visible = names
        swipe_in(ph, ph.list_box, 0.62, True, 600)
        time.sleep(0.4)
        nodes = ph.dump()
    return topics, passes


def scrape_by_screencap(ph, shots_dir, tag):
    """Fallback when the dump has no topic text: one PNG per scroll until the image stops changing."""
    os.makedirs(shots_dir, exist_ok=True)
    prev, n = None, 0
    for _ in range(60):
        h = ph.screencap(os.path.join(shots_dir, "%s_%d.png" % (tag, n)))
        if h == prev:
            os.remove(os.path.join(shots_dir, "%s_%d.png" % (tag, n)))
            break
        prev, n = h, n + 1
        swipe_in(ph, ph.list_box, 0.62, True, 600)
        time.sleep(0.6)
    return n


# ----------------------------------------------------------------------------- main loop
def safe(s):
    return re.sub(r"[^\w\-. ]+", "_", s).strip()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--subjects", help="comma list (Marrow or app names). Default: all except --skip")
    ap.add_argument("--exams", help='comma list of exam refs, e.g. "AIIMS 2017,INICET 2025". Default: all in src/pyq-data.js')
    ap.add_argument("--skip", default="ENT", help="subjects to skip (default ENT, already done)")
    ap.add_argument("--out", default=os.path.join(ROOT, "data", "marrow_raw"))
    ap.add_argument("--shots", default=os.path.join(ROOT, "shots"))
    ap.add_argument("--serial")
    ap.add_argument("--adb")
    ap.add_argument("--force", action="store_true", help="redo combinations that already have a file")
    ap.add_argument("--list-subjects", action="store_true")
    ap.add_argument("--redo-short", action="store_true",
                    help="redo only combinations whose last run had fewer topics than questions")
    a = ap.parse_args()

    exams = [e.strip() for e in a.exams.split(",")] if a.exams else read_exam_refs()
    all_exams = read_exam_refs()
    aliases = read_aliases()
    app_name = lambda marrow: aliases.get(marrow, marrow)
    ph = Phone(a.adb, a.serial)
    if MARROW_PKG not in ph.foreground():
        sys.exit("Marrow is not in the foreground. Open it on the Schema screen first.")
    os.makedirs(a.out, exist_ok=True)
    fail_log = open(os.path.join(a.out, "_failures.log"), "a")
    run_log = open(os.path.join(a.out, "_run.jsonl"), "a")

    # subjects come from the filter panel itself
    open_panel(ph)
    panel_pick(ph, exams[0])
    subj_counts = panel_subjects(ph, all_exams)
    subjects = list(subj_counts)
    subjects_order = list(subj_counts)
    if a.list_subjects:
        for s in subjects:
            print("%-28s -> %s" % (s, app_name(s)))
        return
    skip = {s.strip() for s in a.skip.split(",") if s.strip()}
    if a.subjects:
        want = {s.strip() for s in a.subjects.split(",")}
        subjects = [s for s in subjects if s in want or app_name(s) in want]
    subjects = [s for s in subjects if app_name(s) not in skip and s not in skip]
    todo = [(e, s) for e in exams for s in subjects
            if a.force or not os.path.exists(os.path.join(a.out, safe(app_name(s)), safe(e) + ".json"))]
    if a.redo_short:
        short = set()
        for line in open(os.path.join(a.out, "_run.jsonl"), encoding="utf8"):
            r = json.loads(line)
            if r.get("status") == "fewer-topics-than-questions":
                short.add((r["exam"], r["marrow_subject"]))
            else:
                short.discard((r["exam"], r["marrow_subject"]))
        todo = [(e, s) for e in exams for s in subjects if (e, s) in short]
    print("%d subjects x %d exams, %d combinations to do (%d already saved)" %
          (len(subjects), len(exams), len(todo), len(subjects) * len(exams) - len(todo)), flush=True)

    t_all = time.time()
    sel = {"exam": None, "counts": {}}                    # which exam the panel has selected, and its subject counts
    for i, (exam, subj) in enumerate(todo, 1):
        t0 = time.time()
        rec = {"subject": app_name(subj), "marrow_subject": subj, "exam": exam}
        try:
            if sel["exam"] != exam:                       # first combination for this exam: pick it, read all subject counts
                open_panel(ph)
                total = panel_pick(ph, exam, order=["All"] + all_exams)
                if total is None:
                    raise RuntimeError("exam option not found in panel: " + exam)
                counts = panel_subjects(ph, all_exams)
                # (a question can sit under several subjects, so these counts do not add up to the exam total)
                sel = {"exam": exam, "counts": counts, "open": True}
            else:
                open_panel_fast(ph)
                sel["open"] = True
            expected = sel["counts"].get(subj, 0)
            rec["questions"] = expected
            if expected == 0:                             # no questions: nothing to scrape (the panel hides the subject)
                topics, passes = [], 0
                if sel.get("open"):
                    open_panel(ph)
                    apply_filters(ph)
                    sel["open"] = False
            else:
                shown = panel_pick(ph, subj, pre_swipes=1, order=subjects_order)
                if shown != expected:
                    sel = {"exam": None, "counts": {}}   # the panel is not on the exam we think: start over
                    raise RuntimeError("panel shows %s for %s, expected %d (exam selection lost)" % (shown, subj, expected))
                nodes = apply_filters(ph)
                sel["open"] = False
                topics, passes = scrape_list(ph, nodes, expected)
                if not topics:
                    n = scrape_by_screencap(ph, os.path.join(a.shots, safe(app_name(subj))), safe(exam))
                    rec.update(status="screencap-only", screenshots=n)
                    fail_log.write("%s | %s | no text in dump, saved %d screenshots\n" % (exam, subj, n))
                    run_log.write(json.dumps(rec) + "\n")
                    continue
            rec.update(topics=len(topics), passes=passes)
            status = "ok"
            if len(topics) > expected:
                status = "MORE-TOPICS-THAN-QUESTIONS"
            elif len(topics) < expected:
                status = "fewer-topics-than-questions"   # can be normal when one topic covers several questions
            rec["status"] = status
            d = os.path.join(a.out, safe(app_name(subj)))
            os.makedirs(d, exist_ok=True)
            json.dump(topics, open(os.path.join(d, safe(exam) + ".json"), "w", encoding="utf8"), ensure_ascii=False, indent=0)
            if status != "ok":
                fail_log.write("%s | %s | %s: %d topics, panel says %d questions\n" % (exam, subj, status, len(topics), expected))
        except Exception as e:                           # log and carry on with the next combination
            rec.update(status="error", error=str(e))
            sel = {"exam": None, "counts": {}}
            fail_log.write("%s | %s | %s\n" % (exam, subj, e))
            try:                                         # try to get back to the list screen
                ph.run("shell", "input", "keyevent", "KEYCODE_BACK")
            except Exception:
                pass
        rec["seconds"] = round(time.time() - t0, 1)
        run_log.write(json.dumps(rec) + "\n")
        run_log.flush()
        fail_log.flush()
        print("[%d/%d] %-26s %-14s q=%-4s topics=%-4s %5.1fs  %s" %
              (i, len(todo), app_name(subj), exam, rec.get("questions", "?"), rec.get("topics", "?"), rec["seconds"], rec["status"]), flush=True)
    print("done in %.1f min, %d dumps" % ((time.time() - t_all) / 60, ph.dumps))


if __name__ == "__main__":
    main()
