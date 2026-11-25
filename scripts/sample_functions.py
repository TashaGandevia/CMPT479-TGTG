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
import re
from collections import Counter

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

# --- C x O stratified mode (redesign; see DECISIONS.md) ----------------------
# Cells are <C level><O level>, with L = low (hard to test) and H = high (easy),
# so "LH" = low controllability, high observability. The order is fixed so the
# top-up rotation below always plays out the same way.
CO_CELLS = ("LL", "LH", "HL", "HH")


def _num(row, column):
    """Float value of a column, or None if it's missing or malformed."""
    try:
        return float(row[column])
    except (ValueError, KeyError, TypeError):
        return None


def co_cell(row, c_low, c_high):
    """Which C x O cell a function is in, or None if it sits between the cut-offs."""
    c, o = _num(row, "C_norm"), _num(row, "O_norm")
    if c is None or o is None:
        return None
    # C is spread out, so we use the corpus bottom/top 20% like the CTS cut-offs.
    # O is basically binary in the released data (0 = no return value or writes
    # outer state, 1 = returns a value), so we only take exact 0s and 1s.
    c_level = "L" if c <= c_low else "H" if c >= c_high else None
    o_level = "L" if o == 0 else "H" if o == 1 else None
    return c_level + o_level if c_level and o_level else None

# Extra filters for co mode only (the CTS sample stays reproducible). The team
# found these reviewing the first C x O draw:
#   - generated files (header says "generated ... do not edit")
#   - CLI code and parcel's dev-only packages
#   - functions that hand back a value without a `return` statement (concise
#     arrows, generators). The analyzer only counts `return`, so it scores
#     these O = 0 even though a test can observe their result.
CO_EXCLUDED_FILES = (
    "packages/svelte/src/compiler/errors.js",
    "packages/svelte/src/compiler/warnings.js",
    "packages/svelte/src/internal/client/errors.js",
    "packages/svelte/src/internal/client/warnings.js",
    "packages/svelte/src/internal/server/errors.js",
    "packages/svelte/src/internal/server/warnings.js",
    "packages/svelte/src/internal/shared/errors.js",
    "packages/svelte/src/internal/shared/warnings.js",
    "src/main/plugins/builtin-plugins/production-plugins.js",
    "src/main/plugins/builtin-plugins/development-plugins.js",
    "packages/core/rust/index.js",
)

_file_cache = {}


def function_source(row, repos_dir):
    """The function's source text, starting at its first character (position from the uid)."""
    try:
        file_and_start, cols, _end_col, _name = row["uid"].rsplit(":", 3)
        start = int(file_and_start.rsplit(":", 1)[1])
        start_col, end = (int(x) for x in cols.split("-", 1))
        path = os.path.join(repos_dir, row["project"], row["file"])
        if path not in _file_cache:  # lots of functions share a file, so read each once
            with open(path, encoding="utf-8", errors="replace") as fh:
                _file_cache[path] = fh.read().splitlines()
        lines = _file_cache[path]
    except (OSError, ValueError, IndexError):
        return None
    return "\n".join(lines[start - 1:end])[start_col:]


def returns_without_return_statement(src):
    """True for generators and concise-body arrows like `x => x + 1`."""
    head = src.lstrip()
    if re.match(r"(async\s+)?function\s*\*", head) or re.match(r"(static\s+)?(async\s+)?\*", head):
        return True  # generator: hands values back with yield
    if re.match(r"(async\s+)?function\b", head):
        return False  # plain function declaration/expression, can't be an arrow
    # Walk to the first "=>" or "{" outside brackets. "{" first = method or block body.
    # "=>" first = arrow, and it's concise unless the body starts with "{".
    depth = 0
    for i, ch in enumerate(head):
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth -= 1
        elif depth == 0 and ch == "{":
            return False
        elif depth == 0 and head.startswith("=>", i):
            return not head[i + 2:].lstrip().startswith("{")
    return False


def co_exclusion_reason(row, repos_dir):
    """Why a function is dropped in co mode, or None if it stays."""
    path = row["file"].replace("\\", "/").lower()
    if path.endswith(CO_EXCLUDED_FILES):
        return "generated"
    folders = path.split("/")[:-1]
    if ("cli" in folders or "packages/dev/" in path
            or "packages/utils/create-react-app/" in path):  # parcel's CLI scaffolder
        return "cli/dev tooling"
    # Code that only runs inside a built bundle (HMR clients, bundle loaders).
    # A unit test can't import and call it, so it isn't a fair target.
    if "packages/runtimes/" in path or path.startswith("hot/"):
        return "bundle runtime"
    src = function_source(row, repos_dir)
    if src is None:
        print(f"WARNING: couldn't read source for {row['project']} {row['uid']}")
        return None  # keep it, but the warning tells us to look
    if returns_without_return_statement(src):
        return "returns without `return` (O mis-scored)"
    return None

def sample_co(corpus, args):
    """Draw n functions per project per C x O cell, topping up cells that come up short."""
    all_c = sorted(v for v in (_num(r, "C_norm") for r in corpus) if v is not None)
    c_low = percentile(all_c, args.c_low_pct)
    c_high = percentile(all_c, args.c_high_pct)
    print(f"Corpus: {len(corpus):,} functions | C low <= {c_low} | C high >= {c_high} "
          f"| O low == 0 | O high == 1")

    # 1. Shuffle each project's pool per cell with its own seeded generator, so
    #    changing one project or cell never reshuffles the others. The co-mode
    #    filters run first, and we tally why functions were dropped for the report.
    order = {}
    excluded = Counter()
    for project in args.projects:
        eligible = [r for r in corpus
                    if r["project"] == project
                    and is_eligible(r, not args.include_ts, args.min_lines, args.max_lines)
                    and co_cell(r, c_low, c_high) is not None]
        kept = []
        for r in eligible:
            reason = co_exclusion_reason(r, args.repos)
            if reason:
                excluded[reason] += 1
            else:
                kept.append(r)
        eligible = kept
        for cell in CO_CELLS:
            pool = sorted((r for r in eligible if co_cell(r, c_low, c_high) == cell),
                          key=lambda r: r["uid"])
            rng = random.Random(f"{args.seed}-{project}-{cell}")
            order[(project, cell)] = rng.sample(pool, len(pool))  # full shuffle

    # 2. Take the first n of each list. Small pools just give everything they have.
    taken = {key: min(args.n_per_cell, len(funcs)) for key, funcs in order.items()}
    topups = {}

    # 3. Fill each cell's shortfall round-robin over the top-up projects, taking the
    #    next function in that project's seeded order. The turn counter carries
    #    across cells so one repo doesn't soak up every top-up.
    turn = 0
    for cell in CO_CELLS:
        short = args.n_per_cell * len(args.projects) - sum(taken[(p, cell)] for p in args.projects)
        misses = 0
        while short > 0 and misses < len(args.topup_projects):
            p = args.topup_projects[turn % len(args.topup_projects)]
            turn += 1
            if taken[(p, cell)] < len(order[(p, cell)]):
                taken[(p, cell)] += 1
                topups[(p, cell)] = topups.get((p, cell), 0) + 1
                short, misses = short - 1, 0
            else:
                misses += 1  # this project's pool is used up for this cell
        if short > 0:
            print(f"WARNING: cell {cell} is still {short} short after top-ups")

    # Pool size / number taken, so the report can show how much of each pool we used
    print(f"\n{'project':14}" + "".join(f"{c + ' pool/taken':>16}" for c in CO_CELLS))
    for p in args.projects:
        print(f"{p:14}" + "".join(f"{len(order[(p, c)]):>9} / {taken[(p, c)]:<4}" for c in CO_CELLS))
    print("top-ups:", ", ".join(f"{p} {c} +{n}" for (p, c), n in topups.items()) or "none")
    print("excluded by co-mode filters:", dict(excluded) or "none")

    sample = []
    for p in args.projects:
        for cell in CO_CELLS:
            n, extra = taken[(p, cell)], topups.get((p, cell), 0)
            for i, r in enumerate(order[(p, cell)][:n]):
                sample.append({
                    "project": p,
                    "group": cell,
                    "c_level": cell[0],
                    "o_level": cell[1],
                    "topup": int(i >= n - extra),  # the extras are the last ones taken
                    "file": r["file"],
                    "line": r["line"],
                    "function": r["function"],
                    "uid": r["uid"],
                    "lines": function_length(r),
                    "CTS": r["CTS"],
                    "weakest_dimensions": "; ".join(weakest_dimensions(r)),
                    **{col: r[col] for col in DIMENSIONS},
                })
    return sample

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
    # C x O redesign. "cts" stays the default so the original sample still reproduces.
    parser.add_argument("--mode", choices=("cts", "co"), default="cts",
                        help="cts = low/high CTS groups (original); co = C x O cells")
    parser.add_argument("--n-per-cell", type=int, default=3,
                        help="co mode: functions per project per cell")
    parser.add_argument("--c-low-pct", type=float, default=20, help="co mode: low-C percentile")
    parser.add_argument("--c-high-pct", type=float, default=80, help="co mode: high-C percentile")
    parser.add_argument("--topup-projects", nargs="+", default=["prettier", "parcel", "svelte"],
                        help="co mode: projects that fill short cells, in rotation order")
    parser.add_argument("--out", default="sample.csv")
    parser.add_argument("--repos", default="repos",
                        help="co mode: folder holding the cloned repos (to read function source)")
    args = parser.parse_args()

    corpus = load_corpus(args.data)
    if not corpus:
        sys.exit(f"No functions.csv files found under {args.data}")

    if args.mode == "co":
        missing = set(args.topup_projects) - set(args.projects)
        if missing:
            sys.exit(f"--topup-projects not in --projects: {sorted(missing)}")
        sample = sample_co(corpus, args)
        with open(args.out, "w", newline="", encoding="utf-8") as fh:
            writer = csv.DictWriter(fh, fieldnames=list(sample[0].keys()))
            writer.writeheader()
            writer.writerows(sample)
        print(f"\nWrote {len(sample)} functions "
              f"({sum(s['topup'] for s in sample)} top-ups) to {args.out}")
        return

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