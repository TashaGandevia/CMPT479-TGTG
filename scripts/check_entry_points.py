#!/usr/bin/env python3
"""Sanity check for data/entry_points_co.csv (read-only, prints only).

Checks that IDs and function names match the sample, that each entry point is
exported from its entry_file, and that every function without a row is
exported from its own file. A flag means "check by hand", not always "wrong":
the export regex can miss unusual export styles.

Usage: python3 scripts/check_entry_points.py
"""
import csv
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent   # TGTG/
sys.path.insert(0, str(ROOT / "pipeline"))
from common import REPOS, load_sample  # noqa: E402

ENTRY_POINTS = ROOT / "data" / "entry_points_co.csv"


def is_exported(text, name):
    """Inline exports, export lists (multi-line too), default exports and CommonJS."""
    n = re.escape(name)
    return re.search(
        rf"export\s+(default\s+)?(async\s+)?(function\*?|class|const|let|var)\s+{n}\b"
        rf"|export\s*\{{[^}}]*\b{n}\b|export\s+default\s+{n}\b"
        rf"|module\.exports\s*=\s*{n}\b|module\.exports\s*=\s*\{{[^}}]*\b{n}\b|exports\.{n}\b",
        text) is not None


def main():
    if not ENTRY_POINTS.exists():
        sys.exit(f"{ENTRY_POINTS} doesn't exist yet")
    sample = {r["id"]: r for r in load_sample()}
    with open(ENTRY_POINTS, newline="", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    problems, seen = [], set()

    for e in rows:
        fid = e["id"]
        if fid in seen:
            problems.append(f"{fid}: duplicate row")
        seen.add(fid)
        s = sample.get(fid)
        if s is None:
            problems.append(f"{fid}: not in the sample")
            continue
        if s["function"] != e["function"]:
            problems.append(f"{fid}: row says {e['function']!r}, sample says {s['function']!r}")
        if e["exported"] == "on require":
            continue   # runs at require time, no function entry point (node-restify-LL2)
        if not e["entry_point"]:
            problems.append(f"{fid}: no entry point (fallback / special case, check on purpose)")
            continue
        path = REPOS / s["project"] / e["entry_file"]
        if not path.exists():
            problems.append(f"{fid}: entry_file {e['entry_file']} not found")
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for name in e["entry_point"].split(";"):
            name = name.strip().split()[0]   # "webpack → stats.toJson()" -> "webpack"
            if not is_exported(text, name):
                problems.append(f"{fid}: `{name}` doesn't look exported from {e['entry_file']}")

    # Coverage: a function with no row gets "exported, import it directly" in its prompt
    for fid, s in sample.items():
        if fid not in seen:
            text = (REPOS / s["project"] / s["file"]).read_text(encoding="utf-8", errors="replace")
            if not is_exported(text, s["function"]):
                problems.append(f"{fid}: {s['function']} has no row and doesn't look exported")

    print(f"{len(rows)} rows, {len(sample) - len(seen)} functions treated as exported")
    print("\n".join(problems) or "no problems")


if __name__ == "__main__":
    main()