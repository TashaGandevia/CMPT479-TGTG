"""Stage 6: turn exec.json + mutation.json into the RQ1-RQ3 numbers (DECISIONS.md #14).

Confirmatory tests (two-sided, alpha 0.05, Holm within each RQ):
  RQ1  mutation score:     C hint - plain on C-low, O hint - plain on O-low, C+O - plain on LL
  RQ2  execution success:  the same 3 comparisons on the share of the 3 runs that pass
  RQ3  specificity:        Mann-Whitney on (hint - plain), barrier vs. no barrier, for C and O
                           on both measures (4 tests)
Everything printed after RQ3 is exploratory and labelled that way.

--demo runs everything on made-up results so the team can check the code
before looking at any real results.

Usage (from TGTG/):
  python3 pipeline/analyze.py --demo                              # fake results, reads nothing from runs/
  python3 pipeline/analyze.py                                     # real results from runs/
  python3 pipeline/analyze.py --csv results/function_table.csv    # also save the per-function table
"""
import argparse
import csv
import json
import math
import random
from collections import Counter
from statistics import mean, median

from scipy.stats import mannwhitneyu, norm, rankdata, wilcoxon

from common import CELLS, CONDITIONS, REPEATS, ROOT, RUNS, load_sample, run_dir

ALPHA = 0.05
EXEC_STATUSES = ["all_pass", "some_fail", "load_error", "no_tests",
                 "timeout", "crashed", "truncated", "refused", "no_code", "missing"]
FAILURE_KINDS = ["assertion_failures", "runtime_errors", "test_timeouts", "hook_failures"]
DIMENSIONS = ["C_norm", "O_norm", "BC_norm", "AC_norm", "EC_norm", "EL_norm", "SEI_norm"]
N_PERM = 10000   # sign flips for the mutant-weighted check


# A hint is tested on the functions that have its barrier (#14).
# Cells are <C level><O level>, so the first letter is C and the second is O.
def c_low(row):
    return row["group"][0] == "L"

def o_low(row):
    return row["group"][1] == "L"

def both_low(row):
    return row["group"] == "LL"

def is_hh(row):
    return row["group"] == "HH"

# (label, hint, baseline, which functions, description of those functions)
MAIN = [
    ("C hint - plain", "c_hint", "plain", c_low, "C-low (LL+LH)"),
    ("O hint - plain", "o_hint", "plain", o_low, "O-low (LL+HL)"),
    ("C+O - plain", "co_hint", "plain", both_low, "LL"),
]
# (key in the per-function table, label)
MUTATION_MEASURES = [("primary", "mutation score, passing runs only (main)"),
                     ("secondary", "mutation score, failed runs count as 0 (backup check)")]
EXEC_MEASURE = ("exec_share", "share of the 3 runs that pass")


# ---------- loading ----------

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def suite_record(row, cond, rep, ex, mu):
    """One generated suite. For mutation score it only counts as passing if every
    test passed and Stryker scored it inside the function's lines (#8)."""
    passed = bool(ex and ex["status"] == "all_pass"
                  and mu and mu["status"] == "scored" and mu["scope_ok"]
                  and mu["mutation_score"] is not None)
    return {"id": row["id"], "repo": row["project"], "group": row["group"],
            "condition": cond, "rep": rep,
            "exec_status": ex["status"] if ex else "missing",
            "kinds": {k: ex.get(k, 0) for k in FAILURE_KINDS} if ex else dict.fromkeys(FAILURE_KINDS, 0),
            "mut_status": mu["status"] if mu else None,
            "scope_ok": mu["scope_ok"] if mu else None,
            "mutants": mu["mutants"] if mu and mu["status"] == "scored" else None,
            "passed": passed, "score": mu["mutation_score"] if passed else None}


def load_records(rows):
    records = []
    for row in rows:
        for cond in CONDITIONS:
            for rep in range(1, REPEATS + 1):
                d = run_dir(row["id"], cond, rep)
                records.append(suite_record(row, cond, rep,
                                            read_json(d / "exec.json"),
                                            read_json(d / "mutation.json")))
    return records


def fake_records(rows, seed=479):
    """Made-up results, only to exercise the code. C hints help suites run on C-low
    functions and O hints raise scores on O-low ones, roughly like our hypotheses."""
    rng = random.Random(seed)
    records = []
    for row in rows:
        mutants = rng.choice([1, 2, 3, 8, 15, 25, 40])   # a function always has the same mutants
        base = rng.gauss(60, 15)                          # some functions are just easier to test
        for cond in CONDITIONS:
            run_boost = 0.15 if cond in ("c_hint", "co_hint") and c_low(row) else 0.0
            score_boost = 8 if cond in ("o_hint", "co_hint") and o_low(row) else 0
            for rep in range(1, REPEATS + 1):
                ok = rng.random() < 0.6 + run_boost
                status = "all_pass" if ok else rng.choice(["some_fail", "some_fail", "load_error", "timeout"])
                kinds = dict.fromkeys(FAILURE_KINDS, 0)
                if status == "some_fail":
                    kinds[rng.choice(FAILURE_KINDS[:2])] += rng.randint(1, 3)
                score = min(100.0, max(0.0, rng.gauss(base + score_boost, 10)))
                records.append({"id": row["id"], "repo": row["project"], "group": row["group"],
                                "condition": cond, "rep": rep, "exec_status": status,
                                "kinds": kinds, "mut_status": "scored" if ok else None,
                                "scope_ok": True if ok else None,
                                "mutants": mutants if ok else None,
                                "passed": ok, "score": round(score, 2) if ok else None})
    return records


def combine_repeats(records):
    """DECISIONS #8 and #14: one value per function and condition."""
    by_key = {}
    for r in records:
        by_key.setdefault((r["id"], r["condition"]), []).append(r)
    table = {}
    for key, runs in by_key.items():
        scores = [r["score"] for r in runs if r["passed"]]
        mutants = [r["mutants"] for r in runs if r["mutants"] is not None]
        n_exec_ok = sum(r["exec_status"] == "all_pass" for r in runs)
        table[key] = {"n_pass": len(scores),
                      "n_exec_ok": n_exec_ok,
                      "exec_share": n_exec_ok / len(runs),
                      "mutants": max(mutants) if mutants else None,
                      # main: mean over passing runs; a function with 0 passing runs has no value
                      "primary": mean(scores) if scores else None,
                      # backup: failed runs count as 0, so every function has a value
                      "secondary": mean(r["score"] if r["passed"] else 0.0 for r in runs)}
    return table


# ---------- stats helpers ----------

def subset(rows, select, repo=None, without=None):
    """Rows that pass select(), optionally only one repo or leaving one repo out."""
    return [r for r in rows if select(r)
            and (repo is None or r["project"] == repo)
            and (without is None or r["project"] != without)]


def paired_diffs(table, rows, a, b, measure):
    """{function id: a minus b}, only where both sides have a value."""
    diffs = {}
    for row in rows:
        x, y = table[(row["id"], a)][measure], table[(row["id"], b)][measure]
        if x is not None and y is not None:
            diffs[row["id"]] = x - y
    return diffs


def rank_biserial(diffs):
    """Matched-pairs rank-biserial correlation (-1 to 1, 0 = no effect).
    Zero differences are dropped, the same as Wilcoxon's default."""
    nonzero = [d for d in diffs if d != 0]
    if not nonzero:
        return 0.0
    ranks = rankdata([abs(d) for d in nonzero])
    pos = sum(r for r, d in zip(ranks, nonzero) if d > 0)
    neg = sum(r for r, d in zip(ranks, nonzero) if d < 0)
    return (pos - neg) / (pos + neg)


def hodges_lehmann(diffs, conf=0.95):
    """Hodges-Lehmann estimate (median of all pairwise averages) with a CI from
    the signed-rank normal approximation. Shows how big the shift is, not just
    whether it's significant."""
    n = len(diffs)
    walsh = sorted((diffs[i] + diffs[j]) / 2 for i in range(n) for j in range(i, n))
    z = norm.ppf(1 - (1 - conf) / 2)
    c = math.floor(n * (n + 1) / 4 - z * math.sqrt(n * (n + 1) * (2 * n + 1) / 24))
    c = max(c, 1)   # tiny samples: the CI is just the full range
    return median(walsh), walsh[c - 1], walsh[len(walsh) - c]


def paired_test(diffs):
    """Two-sided Wilcoxon signed-rank on paired differences, plus effect sizes."""
    res = {"n": len(diffs), "zeros": sum(d == 0 for d in diffs), "p": None}
    if not diffs:
        return res
    res.update(median=median(diffs), mean=mean(diffs), r=rank_biserial(diffs),
               hl=hodges_lehmann(diffs))
    if res["zeros"] < len(diffs):
        res["p"] = wilcoxon(diffs, zero_method="wilcox", alternative="two-sided").pvalue
    return res


def unpaired_test(x, y):
    """Two-sided Mann-Whitney U, plus rank-biserial r (> 0 means x tends to be larger)."""
    res = {"n": (len(x), len(y)), "p": None}
    if not x or not y:
        return res
    u = mannwhitneyu(x, y, alternative="two-sided")
    res.update(p=u.pvalue, r=2 * u.statistic / (len(x) * len(y)) - 1,
               med_x=median(x), med_y=median(y))
    return res


def holm(pvals):
    """Holm step-down adjusted p-values, in the same order. None stays None."""
    order = sorted((p, i) for i, p in enumerate(pvals) if p is not None)
    adjusted, running = [None] * len(pvals), 0.0
    for rank, (p, i) in enumerate(order):
        running = max(running, min(1.0, (len(order) - rank) * p))
        adjusted[i] = running
    return adjusted


def fmt_p(p):
    """Never print p=0.0000; very small p-values show as p<0.0001."""
    if p is None:
        return "p=   -  "
    return "p<0.0001" if p < 0.0001 else f"p={p:.4f}"


def paired_line(res, adj=None, show_holm=False):
    if not res["n"]:
        return "n=0"
    hl, lo, hi = res["hl"]
    line = (f"n={res['n']:<3} zeros={res['zeros']:<2} median={res['median']:+7.2f} "
            f"mean={res['mean']:+7.2f}  HL={hl:+7.2f} [{lo:+.2f}, {hi:+.2f}]  "
            f"r={res['r']:+.2f}  {fmt_p(res['p'])}")
    if show_holm:
        flag = "  *" if adj is not None and adj < ALPHA else ""
        line += f"  Holm {fmt_p(adj)}{flag}"
    return line


# ---------- confirmatory (RQ1-RQ3) ----------

def report_main_family(table, rows, measure, label):
    """The 3 main comparisons on one measure, Holm-corrected together."""
    print(f"\n[{label}]")
    results = [paired_test(list(paired_diffs(table, subset(rows, sel), hint, base, measure).values()))
               for _, hint, base, sel, _ in MAIN]
    adjusted = holm([r["p"] for r in results])
    for (name, _, _, _, funcs), res, adj in zip(MAIN, results, adjusted):
        print(f"  {name:<15} {funcs:<14} {paired_line(res, adj, show_holm=True)}")


def report_rq1(table, rows):
    print("\n== RQ1: mutation score (confirmatory, Holm across the 3 comparisons) ==")
    for measure, label in MUTATION_MEASURES:
        report_main_family(table, rows, measure, label)


def report_rq2(table, rows):
    print("\n== RQ2: execution success (confirmatory, Holm across the 3 comparisons) ==")
    report_main_family(table, rows, *EXEC_MEASURE)


def report_rq3(table, rows):
    """Is a hint's gain bigger on functions with its barrier than without it?"""
    print("\n== RQ3: specificity (confirmatory, Holm across the 4 tests) ==")
    print("  Mann-Whitney on (hint - plain): functions with the barrier vs. without it")
    tests = []
    for hint, sel, dim in (("c_hint", c_low, "C"), ("o_hint", o_low, "O")):
        for measure, label in (("primary", "mutation score"), (EXEC_MEASURE[0], "execution success")):
            with_barrier = list(paired_diffs(table, subset(rows, sel), hint, "plain", measure).values())
            without = list(paired_diffs(table, subset(rows, lambda r, s=sel: not s(r)),
                                        hint, "plain", measure).values())
            tests.append((f"{dim} hint, {label}", unpaired_test(with_barrier, without)))
    adjusted = holm([res["p"] for _, res in tests])
    for (name, res), adj in zip(tests, adjusted):
        if res["p"] is None:
            print(f"  {name:<30} n={res['n']}  can't test")
            continue
        n1, n2 = res["n"]
        flag = "  *" if adj < ALPHA else ""
        print(f"  {name:<30} n={n1}/{n2}  median gain {res['med_x']:+7.2f} vs {res['med_y']:+7.2f}  "
              f"r={res['r']:+.2f}  {fmt_p(res['p'])}  Holm {fmt_p(adj)}{flag}")


# ---------- exploratory ----------

def report_combined_vs_single(table, rows):
    print("\n== Exploratory: C+O vs. each single hint, on LL (no correction) ==")
    for measure, label in (("primary", "mutation score"), (EXEC_MEASURE[0], "execution success")):
        for single in ("c_hint", "o_hint"):
            d = list(paired_diffs(table, subset(rows, both_low), "co_hint", single, measure).values())
            print(f"  co_hint - {single:<7} {label:<18} {paired_line(paired_test(d))}")


def report_hh_baseline(table, rows):
    """HH has no barrier on either dimension, so hints shouldn't help much here."""
    print("\n== Exploratory: HH no-barrier baseline (no correction) ==")
    for measure, label in (("primary", "mutation score"), (EXEC_MEASURE[0], "execution success")):
        for hint in ("c_hint", "o_hint", "co_hint"):
            d = list(paired_diffs(table, subset(rows, is_hh), hint, "plain", measure).values())
            print(f"  {hint:<7} - plain  {label:<18} {paired_line(paired_test(d))}")


def report_per_repo(table, rows):
    """Median difference per repo. Only ~3-8 functions each, so no tests."""
    print("\n== Exploratory: per repo, median (hint - plain) ==")
    repos = sorted({r["project"] for r in rows})
    for measure, label in (("primary", "mutation score"), (EXEC_MEASURE[0], "execution success")):
        print(f"\n  [{label}]")
        for name, hint, base, sel, _ in MAIN:
            parts = []
            for repo in repos:
                d = list(paired_diffs(table, subset(rows, sel, repo=repo), hint, base, measure).values())
                parts.append(f"{repo}: n={len(d)} {median(d):+.2f}" if d else f"{repo}: n=0")
            print(f"  {name:<15} " + "   ".join(parts))


def report_loro(table, rows):
    """Leave one repo out: does any single repo drive the result?"""
    print("\n== Exploratory: leave one repo out ==")
    repos = sorted({r["project"] for r in rows})
    for measure, label in (("primary", "mutation score"), (EXEC_MEASURE[0], "execution success")):
        print(f"\n  [{label}]")
        for name, hint, base, sel, _ in MAIN:
            for repo in repos:
                d = list(paired_diffs(table, subset(rows, sel, without=repo), hint, base, measure).values())
                print(f"  {name:<15} without {repo:<13} {paired_line(paired_test(d))}")


def function_mutants(table, fid):
    """Mutants in the function's lines (the same for every suite that got scored)."""
    counts = [table[(fid, c)]["mutants"] for c in CONDITIONS if table[(fid, c)]["mutants"]]
    return max(counts) if counts else None


def weighted_signflip(diffs, weights, seed=479):
    """Mutant-weighted mean difference, with a paired sign-flip permutation p-value."""
    rng = random.Random(seed)
    total = sum(weights)
    observed = sum(w * d for w, d in zip(weights, diffs)) / total
    extreme = 0
    for _ in range(N_PERM):
        flipped = sum(w * d * rng.choice((1, -1)) for w, d in zip(weights, diffs)) / total
        extreme += abs(flipped) >= abs(observed)
    return observed, (extreme + 1) / (N_PERM + 1)


def report_weighted(table, rows):
    """Weight each function by its mutant count, so a function with 1 mutant
    (which can only score 0 or 100) counts for less."""
    print("\n== Exploratory: mutant-weighted check, mutation score (main measure) ==")
    for name, hint, base, sel, _ in MAIN:
        diffs = paired_diffs(table, subset(rows, sel), hint, base, "primary")
        pairs = [(d, function_mutants(table, fid)) for fid, d in diffs.items()]
        pairs = [(d, w) for d, w in pairs if w]
        if not pairs:
            print(f"  {name:<15} n=0")
            continue
        est, p = weighted_signflip([d for d, _ in pairs], [w for _, w in pairs])
        print(f"  {name:<15} n={len(pairs):<3} weighted mean diff={est:+6.2f}  p={p:.4f} (sign-flip)")


def report_exec_detail(records):
    """Descriptive: what happened to each suite, and why failed tests failed."""
    print("\n== Descriptive: stage-4 status by cell and condition ==")
    print(f"  {'':<14}" + "".join(f"{s:>11}" for s in EXEC_STATUSES))
    for cell in CELLS:
        for cond in CONDITIONS:
            c = Counter(r["exec_status"] for r in records if r["group"] == cell and r["condition"] == cond)
            print(f"  {cell:<4} {cond:<9}" + "".join(f"{c.get(s, 0):>11}" for s in EXEC_STATUSES))

    # A failed test either reached its assertion, or broke before getting there
    print("\n  Failed tests by kind")
    for cell in CELLS:
        for cond in CONDITIONS:
            kinds = Counter()
            for r in records:
                if r["group"] == cell and r["condition"] == cond:
                    kinds.update(r["kinds"])
            print(f"  {cell:<4} {cond:<9}" + "".join(f"{k}={kinds[k]:<4} " for k in FAILURE_KINDS))


def report_covariates(rows):
    """The other 5 dimensions aren't controlled, so show how the cells differ on them."""
    print("\n== Descriptive: mean normalized dimension scores per cell ==")
    print("  cell" + "".join(f"{d.removesuffix('_norm'):>7}" for d in DIMENSIONS))
    for cell in CELLS:
        in_cell = [r for r in rows if r["group"] == cell]
        cols = []
        for d in DIMENSIONS:
            vals = [float(r[d]) for r in in_cell if r.get(d) not in (None, "")]
            cols.append(f"{mean(vals):>7.2f}" if vals else f"{'-':>7}")
        print(f"  {cell:<4}" + "".join(cols))


# ---------- data check and export ----------

def report_data_check(records):
    """What's in runs/, so a half-finished Stryker run can't slip through."""
    print("== Data check ==")
    print("  stage 4:", dict(Counter(r["exec_status"] for r in records)))
    passing = [r for r in records if r["exec_status"] == "all_pass"]
    print("  Stryker on all_pass suites:", dict(Counter(r["mut_status"] or "not run yet" for r in passing)))
    outside = sum(r["mut_status"] == "scored" and not r["scope_ok"] for r in passing)
    print(f"  scored, but mutants outside the function's lines: {outside}")
    if any(r["mut_status"] is None for r in passing):
        print("  WARNING: some all_pass suites have no mutation.json yet. Finish run_stryker.py --all first.")


def write_csv(path, table, rows):
    """One row per function and condition, for plots and the report's tables."""
    fields = ["id", "repo", "cell", "condition", "n_exec_ok", "exec_share",
              "n_pass", "mutants", "primary", "secondary"]
    with open(path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            for cond in CONDITIONS:
                t = table[(row["id"], cond)]
                writer.writerow({"id": row["id"], "repo": row["project"], "cell": row["group"],
                                 "condition": cond, **{k: t[k] for k in fields[4:]}})
    print(f"\nwrote {path}")


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--demo", action="store_true", help="run on made-up results")
    ap.add_argument("--csv", help="also write the per-function table to this path")
    args = ap.parse_args()

    # RQ1-RQ3 only make sense on the main study; the deep run has its own script
    if not args.demo and RUNS != ROOT / "runs":
        raise SystemExit("analyze.py is for the main study (runs/). For the deep run, use analyze_deep.py")

    rows = load_sample()
    records = fake_records(rows) if args.demo else load_records(rows)
    table = combine_repeats(records)
    if args.demo:
        print("DEMO: made-up results, not real data\n")

    report_data_check(records)
    print(f"\nAll tests two-sided, alpha={ALPHA}. * = significant after Holm.")
    report_rq1(table, rows)
    report_rq2(table, rows)
    report_rq3(table, rows)

    print("\n" + "-" * 30 + " exploratory and descriptive " + "-" * 30)
    report_combined_vs_single(table, rows)
    report_hh_baseline(table, rows)
    report_per_repo(table, rows)
    report_loro(table, rows)
    report_weighted(table, rows)
    report_exec_detail(records)
    report_covariates(rows)

    if args.csv:
        write_csv(args.csv, table, rows)


if __name__ == "__main__":
    main()