"""Shared helpers for the TGTG pipeline.

Loads the frozen sample and gives every function a stable ID. We can't key
on function names because some repeat (webpack has two getSchema functions).
"""
import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent   # TGTG/
SAMPLE = ROOT / "data" / "tgtg_sample.csv"
REPOS = ROOT / "repos"
RUNS = ROOT / "runs"
RESULTS = ROOT / "results"
CONDITIONS = ["plain", "generic", "guided"]
REPEATS = 3   # DECISIONS.md #2: 3 generations per function per condition

# A uid looks like "lib/plugins/pre/pause.js:13:0-48:1:pauseStream"
UID_RE = re.compile(r"^(?P<file>.+):(?P<start>\d+):\d+-(?P<end>\d+):\d+:(?P<name>.+)$")


def load_repo_config():
    """Per-repo settings we worked out during the pilot."""
    with open(ROOT / "pipeline" / "repos.json", encoding="utf-8") as fh:
        return json.load(fh)


def load_sample():
    """Read the 96 rows in CSV order and add id, start and end.

    IDs are <repo>-<L|H><n>, numbered in file order, so they never change
    as long as the sample CSV stays frozen.
    """
    rows, counters = [], {}
    with open(SAMPLE, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            m = UID_RE.match(row["uid"])
            if not m:
                raise ValueError(f"can't parse uid {row['uid']!r}")
            key = (row["project"], row["group"])
            counters[key] = counters.get(key, 0) + 1
            row["id"] = f"{row['project']}-{row['group'][0].upper()}{counters[key]}"
            row["start"], row["end"] = int(m["start"]), int(m["end"])
            rows.append(row)
    return rows


def run_dir(fid, condition, rep=1):
    """Folder that holds everything for one generated suite."""
    return RUNS / fid / f"{condition}-r{rep}"


if __name__ == "__main__":
    # Sanity check: 96 unique IDs, and each uid's line range matches the "lines" column
    rows = load_sample()
    ids = [r["id"] for r in rows]
    print(f"{len(rows)} rows, {len(set(ids))} unique ids")
    bad = [r["id"] for r in rows if r["end"] - r["start"] + 1 != int(r["lines"])]
    print("line-range mismatches:", bad or "none")
    repos = load_repo_config()
    print("repos missing from repos.json:", sorted({r["project"] for r in rows} - repos.keys()) or "none")