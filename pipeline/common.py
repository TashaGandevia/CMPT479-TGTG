"""Shared helpers for the TGTG pipeline.

Loads the frozen sample and gives every function a stable ID. We can't key
on function names because some repeat (webpack has two getSchema functions).
"""
import csv
import json
import os
import re
import sys
from pathlib import Path
from collections import Counter

ROOT = Path(__file__).resolve().parent.parent   # TGTG/
SAMPLE = ROOT / "data" / "tgtg_sample_co.csv"     # C x O redesign: 72 functions, 18 per cell
PILOT_SAMPLE = ROOT / "data" / "tgtg_sample.csv"  # original CTS sample; the 6 pilot functions come from it
CELLS = ("LL", "LH", "HL", "HH")                  # <C level><O level>, L = hard to test, H = easy
REPOS = ROOT / "repos"
RESULTS = ROOT / "results"
CONDITIONS = ["plain", "c_hint", "o_hint", "co_hint"]   # DECISIONS.md #13
# Round 2 (DECISIONS.md #17): the function-specific hint. Kept out of CONDITIONS on purpose,
# so the frozen round 1 analysis (#14) and the deep-repeat check (#16) never see it
ROUND2_CONDITIONS = ["spec_hint"]
ALL_CONDITIONS = CONDITIONS + ROUND2_CONDITIONS

# Main study: runs/ with 3 repeats (DECISIONS.md #2). The deep-repeat check (#16)
# points both somewhere else, one command at a time, e.g.
#   TGTG_RUNS=runs_deep TGTG_REPEATS=100 python3 pipeline/run_tests.py --all
# so the frozen main results in runs/ never get mixed with the deep run.
RUNS = (ROOT / os.environ.get("TGTG_RUNS", "runs")).resolve()
REPEATS = int(os.environ.get("TGTG_REPEATS", "3"))
if not RUNS.is_relative_to(ROOT) or RUNS == ROOT:
    sys.exit(f"TGTG_RUNS has to be a folder inside TGTG/, like runs_deep (got {RUNS})")
if RUNS == ROOT / "runs" and REPEATS != 3:
    # Guard: never write 100 repeats into the main study's folder by accident
    sys.exit("TGTG_REPEATS only goes with a separate folder: set TGTG_RUNS too (e.g. runs_deep)")
if RUNS != ROOT / "runs":
    # Loud on purpose, so nobody mistakes deep-run output for the main study
    print(f"[TGTG] using {RUNS.relative_to(ROOT)}/ with {REPEATS} repeats, not the main runs/",
          file=sys.stderr)
# A uid looks like "lib/plugins/pre/pause.js:13:0-48:1:pauseStream"
UID_RE = re.compile(r"^(?P<file>.+):(?P<start>\d+):\d+-(?P<end>\d+):\d+:(?P<name>.+)$")


def load_repo_config():
    """Per-repo settings we worked out during the pilot."""
    with open(ROOT / "pipeline" / "repos.json", encoding="utf-8") as fh:
        return json.load(fh)


def load_sample(path=SAMPLE):
    """Read the sample rows in CSV order and add id, start and end.

    IDs are <repo>-<group><n>, numbered in file order, so they never change as
    long as the sample CSV stays frozen. In the C x O sample the group is the
    two-letter cell, giving IDs like prettier-LH2. The original CTS sample
    (low/high) keeps its old IDs like prettier-L1, which the pilot and
    self-test checks still use.
    """
    rows, counters = [], {}
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            m = UID_RE.match(row["uid"])
            if not m:
                raise ValueError(f"can't parse uid {row['uid']!r}")
            key = (row["project"], row["group"])
            counters[key] = counters.get(key, 0) + 1
            tag = row["group"] if row["group"] in CELLS else row["group"][0].upper()
            row["id"] = f"{row['project']}-{tag}{counters[key]}"
            row["start"], row["end"] = int(m["start"]), int(m["end"])
            rows.append(row)
    return rows


def run_dir(fid, condition, rep=1):
    """Folder that holds everything for one generated suite."""
    return RUNS / fid / f"{condition}-r{rep}"


if __name__ == "__main__":
    # Sanity check: unique IDs, cell sizes, and each uid's line range matches "lines"
    rows = load_sample()
    ids = [r["id"] for r in rows]
    print(f"{len(rows)} rows, {len(set(ids))} unique ids")
    print("per group:", dict(Counter(r["group"] for r in rows)))
    bad = [r["id"] for r in rows if r["end"] - r["start"] + 1 != int(r["lines"])]
    print("line-range mismatches:", bad or "none")
    repos = load_repo_config()
    print("repos missing from repos.json:", sorted({r["project"] for r in rows} - repos.keys()) or "none")