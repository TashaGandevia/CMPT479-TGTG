"""Round 2, step 3: copy the analyzer's C and O facts for the 72 sampled functions.

DECISIONS.md #17: the specific hints are built only from what the paper's analyzer
detects. TS/ is patched (local branch tgtg/keep-names, saved as
data/analyzer_keep_names.patch) to keep the names behind its counts, and that run
was checked against the paper's scores (scripts/check_names_run.py: 0 changed).

The analyzer's output only lives in TS/output/ (not tracked), so this copies just
the facts the hints need into data/spec_facts_co.csv. That way the hints can be
rebuilt later without re-running the analyzer.

Usage (from TGTG/):
  python3 scripts/extract_spec_facts.py ../TS/output/names_v1 --dry-run   # print, write nothing
  python3 scripts/extract_spec_facts.py ../TS/output/names_v1             # write the CSV
"""
import argparse
import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pipeline"))
from common import ROOT, load_sample  # noqa: E402

OUT = ROOT / "data" / "spec_facts_co.csv"
FIELDS = ["id", "project", "function", "group",
          "params", "globals", "closures", "imports", "newables",        # controllability
          "has_return", "logs", "io_writes", "hidden_writes",           # observability
          "input_writes"]                                               # hint-only rule (DECISIONS.md #17)


def names(value):
    # The patch stores names as one comma-separated string; add spaces so the CSV is easy to read
    return ", ".join(n for n in value.split(",") if n)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("run_dir", help="the patched analyzer's output folder, e.g. ../TS/output/names_v1")
    ap.add_argument("--dry-run", action="store_true", help="print the facts, don't write the CSV")
    args = ap.parse_args()

    sample = load_sample()
    wanted = {(row["project"], row["uid"]) for row in sample}

    # Read each repo's per-function records once and keep only the sampled ones
    metrics = {}
    for repo in sorted({project for project, _ in wanted}):
        with open(Path(args.run_dir) / repo / "functions.jsonl", encoding="utf-8") as fh:
            for line in fh:
                rec = json.loads(line)
                if (repo, rec["uid"]) in wanted:
                    metrics[(repo, rec["uid"])] = rec["metrics"]

    rows, missing = [], []
    for row in sample:
        m = metrics.get((row["project"], row["uid"]))
        if m is None:
            missing.append(row["id"])
            continue
        c, o = m["C"], m["O"]
        rows.append({
            "id": row["id"], "project": row["project"], "function": row["function"], "group": row["group"],
            "params": c["params"], "globals": names(c["globalNames"]), "closures": names(c["closureNames"]),
            "imports": names(c["importNames"]), "newables": names(c["newableNames"]),
            "has_return": o["hasReturn"], "logs": o["logs"],
            "io_writes": names(o["ioWriteNames"]), "hidden_writes": names(o["hiddenWriteNames"]),
            "input_writes": names(o["inputWriteNames"]),
        })

    if missing:
        sys.exit(f"not found in {args.run_dir}: {', '.join(missing)}")

    # One line per function so the team can eyeball the facts before any hint text is written
    for r in rows:
        c_part = "; ".join(f"{k}: {r[k]}" for k in ("globals", "closures", "imports", "newables") if r[k])
        o_part = "; ".join(f"{k}: {r[k]}" for k in ("io_writes", "hidden_writes", "input_writes") if r[k])
        print(f"{r['id']:<18} params={r['params']} return={r['has_return']} logs={r['logs']} | "
              f"C: {c_part or '-'} | O: {o_part or '-'}")

    if args.dry_run:
        return
    with open(OUT, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    print(f"\nwrote {len(rows)} rows to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()