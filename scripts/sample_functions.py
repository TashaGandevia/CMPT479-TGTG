#!/usr/bin/env python3
"""
TGTG function sampler.

Picks the functions used in the TGTG experiment from the per-function CTS
data released with Mirzaei & Alimadadi (2026):
    https://github.com/SEatSFU/JSTestabilityStudy  (outputs/outputs_v4/<project>/functions.csv)

How it works:
  1. Load every project's functions.csv. The low/high CTS cut-offs are computed
     over the WHOLE corpus (all 30 projects), so "low-CTS" means the same thing
     as in the paper (bottom 20%, CTS <= ~0.73).
  2. Keep only functions a generated test can realistically target:
       - reachable from an entry point (ER == 1)
       - in a plain JavaScript file (.js / .mjs / .cjs) by default
       - not in test, fixture, benchmark, example, script or build folders
       - not anonymous and not a constructor
       - between 3 and 100 lines long, and not machine-generated
       - not in tooling, CLI, setup, playground/demo or bundled-helper folders
  3. For each chosen project, randomly draw N low-CTS and N high-CTS functions
     with a fixed seed, so anyone can rerun this and get the same sample.
  4. For each sampled function, record its two weakest CTS dimensions. These
     drive the hint in the guided prompt.

Usage:
  python3 sample_functions.py --data path/to/outputs/outputs_v4 \
      --projects prettier parcel svelte webpack node-restify preact \
      --n-low 8 --n-high 8 --seed 479 --out data/tgtg_sample.csv
"""

import argparse
import csv
import glob
import os
import random
import sys

# The seven normalized CTS dimensions. In the released data every *_norm column
# is already aligned so that higher = easier to test.
DIMENSIONS = {
    "C_norm": "Controllability",
    "O_norm": "Observability",
    "BC_norm": "Branching complexity",
    "AC_norm": "Async complexity",
    "EC_norm": "Event-driven complexity",
    "EL_norm": "Encapsulation (hidden state)",
    "SEI_norm": "Side effects",
}

JS_EXTENSIONS = (".js", ".mjs", ".cjs")

# Path fragments that mark code a unit test should not target.
EXCLUDED_PATH_PARTS = (
    "test/", "tests/", "__tests__", "__mocks__", ".test.", ".spec.",
    "fixture", "benchmark", "bench/", "example", "examples/",
    "scripts/", "script/", "build/", "dist/", "vendor/", "node_modules/",
    "generated", ".min.", "schemas/",  # machine-generated code
)


def function_length(row):
    """Number of source lines, read from the uid ("file:start:col-end:col:name")."""
    try:
        span = row["uid"].rsplit(":", 3)  # [file:start, col-end, col, name]
        start = int(span[0].rsplit(":", 1)[1])
        end = int(span[1].split("-", 1)[1])
        return end - start + 1
    except (ValueError, IndexError):
        return None

# Whole folders that hold tooling, CLIs, demos or bundled/generated code rather
# than the library itself. Matched against each folder name in the path (not
# as a substring), so e.g. "devtools/" is NOT excluded by "tools".
EXCLUDED_DIRS = {
    "tools", "tooling", "bin", "setup", "playground", "repl",
    "compiled", "bundles",          # vendored, pre-compiled dependencies
    "e2e", "cypress", "test-utils", # end-to-end specs and test helpers
}

# Bundled runtime helpers (e.g. babel-runtime-corejs3/helpers/esm) are
# generated from other source files; *.cy.js are Cypress test specs;
# *.config.* files are build/tool configuration.
EXCLUDED_PATH_PARTS_GENERATED = ("babel-runtime", "/helpers/esm/", ".cy.", ".config.")

EXCLUDED_NAMES = {"<anonymous>", "constructor"}


def load_corpus(data_dir):
    """Read every project's functions.csv into one list of dicts."""
    rows = []
    for path in sorted(glob.glob(os.path.join(data_dir, "*", "functions.csv"))):
        project = os.path.basename(os.path.dirname(path))
        with open(path, newline="", encoding="utf-8") as fh:
            for row in csv.DictReader(fh):
                try:
                    row["CTS"] = float(row["CTS"])
                except (ValueError, KeyError):
                    continue  # skip malformed rows
                row["project"] = project
                rows.append(row)
    return rows


def percentile(sorted_values, pct):
    """Simple nearest-rank percentile on an already sorted list."""
    index = min(int(pct / 100 * len(sorted_values)), len(sorted_values) - 1)
    return sorted_values[index]


def is_eligible(row, js_only, min_lines, max_lines):
    """Apply the filters that make a function a realistic test target."""
    path = row["file"].replace("\\", "/").lower()
    length = function_length(row)
    # Very short functions give Stryker little to mutate; very long ones are
    # too big to fit a focused prompt or test.
    if length is None or not (min_lines <= length <= max_lines):
        return False
    if row.get("ER") != "1":
        return False
    if js_only and not path.endswith(JS_EXTENSIONS):
        return False
    if any(part in path for part in EXCLUDED_PATH_PARTS):
        return False
    if any(part in path for part in EXCLUDED_PATH_PARTS_GENERATED):
        return False
    if any(folder in EXCLUDED_DIRS for folder in path.split("/")[:-1]):
        return False
    if row["function"] in EXCLUDED_NAMES:
        return False
    return True


def weakest_dimensions(row, k=2):
    """Return the k lowest-scoring dimensions (the main testing barriers)."""
    scored = []
    for column, label in DIMENSIONS.items():
        try:
            scored.append((float(row[column]), label))
        except (ValueError, KeyError):
            pass
    scored.sort()
    return [label for value, label in scored[:k] if value < 1.0]


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", required=True, help="path to outputs/outputs_v4")
    parser.add_argument("--projects", nargs="+", required=True)
    parser.add_argument("--n-low", type=int, default=6, help="low-CTS functions per project")
    parser.add_argument("--n-high", type=int, default=6, help="high-CTS functions per project")
    parser.add_argument("--low-pct", type=float, default=20, help="low-CTS cut-off percentile")
    parser.add_argument("--high-pct", type=float, default=80, help="high-CTS cut-off percentile")
    parser.add_argument("--seed", type=int, default=479)
    parser.add_argument("--min-lines", type=int, default=3)
    parser.add_argument("--max-lines", type=int, default=100)
    parser.add_argument("--include-ts", action="store_true",
                        help="also sample TypeScript files (off by default)")
    parser.add_argument("--out", default="sample.csv")
    args = parser.parse_args()

    corpus = load_corpus(args.data)
    if not corpus:
        sys.exit(f"No functions.csv files found under {args.data}")

    # Cut-offs come from the full corpus, matching the paper's global threshold.
    all_cts = sorted(r["CTS"] for r in corpus)
    low_cut = percentile(all_cts, args.low_pct)
    high_cut = percentile(all_cts, args.high_pct)
    print(f"Corpus: {len(corpus):,} functions | low-CTS <= {low_cut} | high-CTS >= {high_cut}")
    print(f"{'project':14} {'low pool':>9} {'high pool':>10}  sampled")

    sample = []
    for project in args.projects:
        eligible = [r for r in corpus
                    if r["project"] == project
                    and is_eligible(r, not args.include_ts, args.min_lines, args.max_lines)]
        if not eligible:
            print(f"{project:14} -- not found or no eligible functions")
            continue

        # Sort by uid first so the random draw does not depend on file order.
        low_pool = sorted((r for r in eligible if r["CTS"] <= low_cut), key=lambda r: r["uid"])
        high_pool = sorted((r for r in eligible if r["CTS"] >= high_cut), key=lambda r: r["uid"])

        # One seeded generator per project: adding or removing a project
        # does not change the other projects' samples.
        rng = random.Random(f"{args.seed}-{project}")
        low_pick = rng.sample(low_pool, min(args.n_low, len(low_pool)))
        high_pick = rng.sample(high_pool, min(args.n_high, len(high_pool)))

        flag = ""
        if len(low_pick) < args.n_low or len(high_pick) < args.n_high:
            flag = "  <-- not enough candidates"
        print(f"{project:14} {len(low_pool):9} {len(high_pool):10}  "
              f"{len(low_pick)} low + {len(high_pick)} high{flag}")

        for group, picks in (("low", low_pick), ("high", high_pick)):
            for r in picks:
                sample.append({
                    "project": project,
                    "group": group,
                    "file": r["file"],
                    "line": r["line"],
                    "function": r["function"],
                    "uid": r["uid"],
                    "lines": function_length(r),
                    "CTS": r["CTS"],
                    "weakest_dimensions": "; ".join(weakest_dimensions(r)),
                    **{col: r[col] for col in DIMENSIONS},
                })

    with open(args.out, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(sample[0].keys()) if sample else ["project"])
        writer.writeheader()
        writer.writerows(sample)

    lows = sum(1 for s in sample if s["group"] == "low")
    print(f"\nWrote {len(sample)} functions ({lows} low, {len(sample) - lows} high) to {args.out}")


if __name__ == "__main__":
    main()