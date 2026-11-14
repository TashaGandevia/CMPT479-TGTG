#!/usr/bin/env python3
"""
TGTG pilot: turn one StrykerJS JSON report into a row of pilot/results.csv.

Reads the report Stryker writes with the "json" reporter
(reports/tgtg/<function>.json), counts the mutants by status, works out the
mutation score the same way Stryker does, and appends one row to
pilot/results.csv. The CSV and its header are created on the first run.

       mutation score (%) = 100 × (killed + timeout) / (killed + timeout + survived + no_coverage)

Compile and runtime errors are counted in "errors" but left out of the score,
which also matches Stryker.

Usage (from TGTG/):
  python3 pilot/summarize_report.py pilot/node-restify/pauseStream.json \
      --repo node-restify --function pauseStream --group low --runtime 42.7
"""

import argparse
import csv
import json
import os
import sys

# Same as used in the pilot/README.md, in the same order
COLUMNS = ["repo", "function", "group", "mutants", "killed", "timeout",
           "survived", "no_coverage", "errors", "mutation_score", "runtime_s"]

# Stryker's mutant statuses mapped to our columns. Both error types go into
# one "errors" column, since for the pilot we only need to know they happened.
STATUS_COLUMNS = {
    "Killed": "killed",
    "Timeout": "timeout",
    "Survived": "survived",
    "NoCoverage": "no_coverage",
    "CompileError": "errors",
    "RuntimeError": "errors",
}

# These mutants were never actually tested, so they don't count anywhere.
SKIPPED_STATUSES = {"Ignored", "Pending"}

# results.csv sits next to this script, whatever folder it's run from.
DEFAULT_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "results.csv")


def count_mutants(report):
    """Count mutants per status, and note which lines of which files were mutated."""
    counts = {column: 0 for column in set(STATUS_COLUMNS.values())}
    lines_by_file = {}
    for path, file_report in report.get("files", {}).items():
        for mutant in file_report.get("mutants", []):
            status = mutant.get("status")
            if status in SKIPPED_STATUSES:
                continue
            if status not in STATUS_COLUMNS:
                print(f"warning: unknown mutant status {status!r} in {path}", file=sys.stderr)
                continue
            counts[STATUS_COLUMNS[status]] += 1
            lines_by_file.setdefault(path, []).append(mutant["location"]["start"]["line"])
    return counts, lines_by_file


def mutation_score(counts):
    """Stryker's formula, as a percentage. None if no mutant was detected or survived."""
    detected = counts["killed"] + counts["timeout"]
    valid = detected + counts["survived"] + counts["no_coverage"]
    return None if valid == 0 else 100 * detected / valid


def append_row(out_path, row):
    """Add one row to the results CSV, writing the header first if the file is new."""
    is_new = not os.path.exists(out_path) or os.path.getsize(out_path) == 0
    with open(out_path, "a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=COLUMNS)
        if is_new:
            writer.writeheader()
        writer.writerow(row)


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("report", help="path to the Stryker JSON report")
    parser.add_argument("--repo", required=True)
    parser.add_argument("--function", required=True)
    parser.add_argument("--group", required=True, choices=["low", "high"])
    parser.add_argument("--runtime", required=True, type=float,
                        help="wall-clock seconds (the 'real' time from `time`)")
    parser.add_argument("--out", default=DEFAULT_OUT, help="results CSV to append to")
    args = parser.parse_args()

    try:
        with open(args.report, encoding="utf-8") as fh:
            report = json.load(fh)
    except (OSError, json.JSONDecodeError) as err:
        sys.exit(f"Could not read report {args.report}: {err}")

    counts, lines_by_file = count_mutants(report)
    score = mutation_score(counts)

    # Scope check: the pilot only passes if Stryker mutated our one function,
    # so print the file and line range so the team can compare it to the config.
    for path, lines in lines_by_file.items():
        print(f"mutated: {path} lines {min(lines)}-{max(lines)} ({len(lines)} mutants)")
    if len(lines_by_file) > 1:
        print("warning: mutants in more than one file, so the mutate scope is too wide",
              file=sys.stderr)
    if not lines_by_file:
        print("warning: report has no tested mutants", file=sys.stderr)

    row = {
        "repo": args.repo,
        "function": args.function,
        "group": args.group,
        "mutants": sum(counts.values()),
        **counts,
        "mutation_score": "" if score is None else round(score, 2),
        "runtime_s": round(args.runtime, 1),
    }
    append_row(args.out, row)

    shown = "n/a" if score is None else f"{score:.2f}%"
    print(f"{args.repo}/{args.function}: {row['mutants']} mutants, score {shown} -> {args.out}")


if __name__ == "__main__":
    main()