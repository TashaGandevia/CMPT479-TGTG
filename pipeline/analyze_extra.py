"""Extra checks: TestPilot-aligned measures (DECISIONS.md #18) and cut-off robustness (#19).

Nothing here is Holm-corrected; the confirmatory tests stay in analyze.py (round 1)
and analyze_round2.py (round 2). analyze.py stays frozen; this only imports its helpers.

#18 TestPilot's measures, our versions (same paired Wilcoxon as #14):
  pass rate        passed / (passed + failed) per suite; a suite that didn't load counts as 0
  mutants reached  (mutants - no_coverage) / mutants, scored all_pass suites only
                   (a proxy for TestPilot's coverage: mutants the tests reach, not lines)
#19 cut-off checks:
  stricter cut-off  the C comparisons again on the corpus's bottom 10% of C
                    (numbers only, no test, if fewer than 10 functions qualify)
  sliding scale     Spearman between (c_hint - plain) and C_norm within C-low;
                    a negative rho means the hint helps more on harder-to-control functions
  O split           share of corpus functions at exactly 0 and exactly 1

Usage (from TGTG/):
  python3 pipeline/analyze_extra.py --corpus ../TS/outputs/outputs_v4
"""
import argparse
import math
import sys
from statistics import mean, median

from scipy.stats import spearmanr

from analyze import (EXEC_MEASURE, MAIN, both_low, c_low, combine_repeats, fmt_p, paired_diffs,
                     paired_line, paired_test, read_json, subset, suite_record)
from common import ALL_CONDITIONS, CELLS, REPEATS, ROOT, RUNS, load_sample, run_dir

# Same corpus loader and percentile rule the sampler used for the 0.5556 cut-off (#15)
sys.path.insert(0, str(ROOT / "scripts"))
from sample_functions import load_corpus, percentile  # noqa: E402

STRICT_PCT = 10
MIN_FOR_TEST = 10                     # #19: smaller groups get numbers only
LOADED = ("all_pass", "some_fail")    # suites whose tests actually ran
RQ3_PAIRS = [("spec - co_hint", "spec_hint", "co_hint"), ("spec - plain", "spec_hint", "plain")]
TP_MEASURES = [("pass_rate", "pass rate"), ("reached", "mutants reached")]
MEASURES = [("primary", "mutation score"), (EXEC_MEASURE[0], "execution success")]


def has_barrier(row):
    return row["group"] != "HH"


def as_float(row, column):
    try:
        return float(row[column])
    except (ValueError, KeyError, TypeError):
        return None


# ---------- loading ----------

def load(rows):
    """Suite records (as in analyze.py) plus TestPilot's two measures per function and condition."""
    records, extra = [], {}
    for row in rows:
        for cond in ALL_CONDITIONS:
            rates, reached = [], []
            for rep in range(1, REPEATS + 1):
                d = run_dir(row["id"], cond, rep)
                ex, mu = read_json(d / "exec.json"), read_json(d / "mutation.json")
                rec = suite_record(row, cond, rep, ex, mu)
                records.append(rec)
                # Pass rate: share of tests that passed; a suite that never ran its tests counts as 0
                ran = bool(ex) and ex["status"] in LOADED and ex["passed"] + ex["failed"] > 0
                rates.append(ex["passed"] / (ex["passed"] + ex["failed"]) if ran else 0.0)
                # Mutants reached: only suites that got a mutation score, same rule as #8
                if rec["passed"] and mu["mutants"]:
                    reached.append((mu["mutants"] - mu["no_coverage"]) / mu["mutants"])
            extra[(row["id"], cond)] = {"pass_rate": mean(rates),
                                        "reached": mean(reached) if reached else None}
    return records, extra


# ---------- #18 ----------

def report_testpilot(extra, rows):
    print("== #18 TestPilot-aligned measures (extra, no correction) ==")
    for key, label in TP_MEASURES:
        print(f"\n  {label}: mean per cell (functions with a value)")
        print(f"  {'cell':<5}" + "".join(f"{c:>11}" for c in ALL_CONDITIONS))
        for cell in CELLS:
            cols = []
            for c in ALL_CONDITIONS:
                vals = [extra[(r["id"], c)][key] for r in rows
                        if r["group"] == cell and extra[(r["id"], c)][key] is not None]
                cols.append(f"{mean(vals):>11.2f}" if vals else f"{'-':>11}")
            print(f"  {cell:<5}" + "".join(cols))

    print("\n  paired Wilcoxon: the #14 comparisons (round 1) and the RQ3 comparisons (round 2)")
    comps = [(name, a, b, sel, funcs) for name, a, b, sel, funcs in MAIN]
    comps += [(name, a, b, has_barrier, "LL+LH+HL") for name, a, b in RQ3_PAIRS]
    for key, label in TP_MEASURES:
        for name, a, b, sel, funcs in comps:
            diffs = list(paired_diffs(extra, subset(rows, sel), a, b, key).values())
            print(f"  {label:<16} {name:<15} {funcs:<14} {paired_line(paired_test(diffs))}")


# ---------- #19 ----------

def small_or_test(diffs):
    """Full test if there are enough functions, otherwise just the numbers (#19)."""
    if len(diffs) >= MIN_FOR_TEST:
        return paired_line(paired_test(diffs))
    if diffs:
        return (f"n={len(diffs)}  mean={mean(diffs):+.2f}  median={median(diffs):+.2f}"
                f"  (under {MIN_FOR_TEST} functions: no test)")
    return "n=0"


def report_cutoffs(table, rows, corpus_dir):
    print("\n== #19 cut-off robustness checks (no correction) ==")
    corpus = load_corpus(corpus_dir)
    all_c = sorted(v for v in (as_float(r, "C_norm") for r in corpus) if v is not None)
    cut20, strict = percentile(all_c, 20), percentile(all_c, STRICT_PCT)
    # Sanity check: the 20% line should come out as the 0.5556 the sample used
    print(f"  corpus: {len(all_c):,} functions with a C score | bottom 20% <= {cut20} (#15) "
          f"| bottom {STRICT_PCT}% <= {strict}")

    lows = subset(rows, c_low)
    strict_rows = [r for r in lows if float(r["C_norm"]) <= strict]
    by_cell = {cell: sum(r["group"] == cell for r in strict_rows) for cell in ("LL", "LH")}
    print(f"\n  stricter cut-off: {len(strict_rows)} of {len(lows)} C-low functions qualify {by_cell}")
    for measure, mlabel in MEASURES:
        for name, a, b, sel in (("C hint - plain", "c_hint", "plain", c_low),
                                ("C+O - plain", "co_hint", "plain", both_low)):
            for tag, group in (("bottom 20%", lows), (f"bottom {STRICT_PCT}%", strict_rows)):
                diffs = list(paired_diffs(table, [r for r in group if sel(r)], a, b, measure).values())
                print(f"  {name:<15} {mlabel:<18} {tag:<11} {small_or_test(diffs)}")

    print("\n  sliding scale: Spearman between (c_hint - plain) and C_norm, C-low functions")
    cnorm = {r["id"]: float(r["C_norm"]) for r in lows}
    for measure, mlabel in MEASURES:
        diffs = paired_diffs(table, lows, "c_hint", "plain", measure)
        res = spearmanr([cnorm[f] for f in diffs], list(diffs.values()))
        if math.isnan(res.statistic):
            print(f"  {mlabel:<18} n={len(diffs):<3} no variation, can't compute")
        else:
            print(f"  {mlabel:<18} n={len(diffs):<3} rho={res.statistic:+.2f}  {fmt_p(res.pvalue)}")

    all_o = [v for v in (as_float(r, "O_norm") for r in corpus) if v is not None]
    zero, one = sum(v == 0 for v in all_o), sum(v == 1 for v in all_o)
    print(f"\n  O split: {zero / len(all_o):.1%} of {len(all_o):,} corpus functions have O = 0, "
          f"{one / len(all_o):.1%} have O = 1, {1 - (zero + one) / len(all_o):.1%} in between")


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--corpus", required=True, help="the paper's outputs/outputs_v4 folder")
    args = ap.parse_args()
    if RUNS != ROOT / "runs":
        raise SystemExit("run without TGTG_RUNS: this is for the main study in runs/")

    rows = load_sample()
    records, extra = load(rows)
    table = combine_repeats(records)
    report_testpilot(extra, rows)
    report_cutoffs(table, rows, args.corpus)


if __name__ == "__main__":
    main()