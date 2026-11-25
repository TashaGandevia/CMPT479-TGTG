"""Stage 6: turn exec.json + mutation.json into the RQ1 and RQ2 numbers.

--demo runs everything on made-up results so the team can check it before
real runs exist.

Usage (from TGTG/):
  python3 pipeline/analyze.py --demo   # fake results, reads nothing
  python3 pipeline/analyze.py          # real results from runs/
"""
import argparse
import json
import random
from collections import Counter
from statistics import mean, median

from scipy.stats import mannwhitneyu, rankdata, wilcoxon

from common import CONDITIONS, REPEATS, load_sample, run_dir

# guided vs plain is the main comparison; guided vs generic checks the effect
# isn't just from a longer prompt (DECISIONS #12)
PAIRS = [("guided", "plain"), ("guided", "generic")]
GROUPS = ["low", "high"]
EXEC_STATUSES = ["all_pass", "some_fail", "load_error", "no_tests",
                 "timeout", "crashed", "truncated", "refused", "no_code", "missing"]
FAILURE_KINDS = ["assertion_failures", "runtime_errors", "test_timeouts", "hook_failures"]
N_PERM = 10000   # sign flips for the mutant-weighted check


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def suite_record(row, cond, rep, ex, mu):
    """One generated suite. It counts as passing only if every test passed and
    Stryker scored it inside the function's lines."""
    passed = bool(ex and ex["status"] == "all_pass"
                  and mu and mu["status"] == "scored" and mu["scope_ok"]
                  and mu["mutation_score"] is not None)
    return {"id": row["id"], "repo": row["project"], "group": row["group"],
            "condition": cond, "rep": rep,
            "exec_status": ex["status"] if ex else "missing",
            "kinds": {k: ex.get(k, 0) for k in FAILURE_KINDS} if ex else dict.fromkeys(FAILURE_KINDS, 0),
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
    """Made-up results with a small guided boost, only to exercise the code."""
    rng = random.Random(seed)
    records = []
    for row in rows:
        mutants = rng.choice([1, 2, 3, 8, 15, 25, 40])   # a function always has the same mutants
        for cond in CONDITIONS:
            boost = 8 if cond == "guided" else 0
            for rep in range(1, REPEATS + 1):
                ok = rng.random() < (0.75 if cond == "guided" else 0.65)
                status = "all_pass" if ok else rng.choice(["some_fail", "some_fail", "load_error", "timeout"])
                kinds = dict.fromkeys(FAILURE_KINDS, 0)
                if status == "some_fail":
                    kinds[rng.choice(FAILURE_KINDS[:2])] += rng.randint(1, 3)
                score = min(100.0, max(0.0, rng.gauss(65 + boost, 15)))
                records.append({"id": row["id"], "repo": row["project"], "group": row["group"],
                                "condition": cond, "rep": rep, "exec_status": status,
                                "kinds": kinds, "mutants": mutants if ok else None,
                                "passed": ok, "score": round(score, 2) if ok else None})
    return records


def combine_repeats(records):
    """DECISIONS #8: mean over passing runs (primary), and failed = 0 (secondary)."""
    by_key = {}
    for r in records:
        by_key.setdefault((r["id"], r["condition"]), []).append(r)
    table = {}
    for key, runs in by_key.items():
        scores = [r["score"] for r in runs if r["passed"]]
        mutants = [r["mutants"] for r in runs if r["mutants"] is not None]
        table[key] = {"n_pass": len(scores),
                      "n_exec_ok": sum(r["exec_status"] == "all_pass" for r in runs),
                      "mutants": max(mutants) if mutants else None,
                      "primary": mean(scores) if scores else None,
                      "secondary": mean(r["score"] if r["passed"] else 0.0 for r in runs)}
    return table


def subset(rows, group, repo=None, without=None):
    """Rows in one CTS group, optionally only one repo or leaving one repo out."""
    return [r for r in rows if r["group"] == group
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

def fmt_p(p):
    """Never print p=0.0000; very small p-values show as p<0.0001."""
    return "p<0.0001" if p < 0.0001 else f"p={p:.4f}"

def wilcoxon_line(diffs):
    """One line: n, median difference, Wilcoxon p and effect size."""
    if not diffs or all(d == 0 for d in diffs):
        return f"n={len(diffs):<3} no non-zero differences, can't test"
    return (f"n={len(diffs):<3} median diff={median(diffs):+6.2f}  "
            f"{fmt_p(wilcoxon(diffs).pvalue)}  r={rank_biserial(diffs):+.2f}")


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


def report_rq1(table, rows):
    print("\n== RQ1: mutation score ==")
    for measure in ("primary", "secondary"):
        for a, b in PAIRS:
            print(f"\n[{measure}] {a} - {b}")
            diffs = {g: list(paired_diffs(table, subset(rows, g), a, b, measure).values()) for g in GROUPS}
            for g in GROUPS:
                print(f"  {g:<5} {wilcoxon_line(diffs[g])}")
            # Does the effect differ between low- and high-CTS functions?
            if diffs["low"] and diffs["high"]:
                print(f"  low vs high (Mann-Whitney U): {fmt_p(mannwhitneyu(diffs['low'], diffs['high']).pvalue)}")


def report_per_repo(table, rows, a="guided", b="plain", measure="primary"):
    """Median difference per repo (8 functions per group, too few to test each)."""
    print(f"\n== Per repo: {a} - {b} [{measure}] ==")
    for repo in sorted({r["project"] for r in rows}):
        parts = []
        for g in GROUPS:
            d = list(paired_diffs(table, subset(rows, g, repo=repo), a, b, measure).values())
            parts.append(f"{g}: n={len(d)} median={median(d):+6.2f}" if d else f"{g}: n=0")
        print(f"  {repo:<13} " + "   ".join(parts))


def report_loro(table, rows, a="guided", b="plain", measure="primary"):
    """Leave one repo out: does any single repo drive the result?"""
    print(f"\n== Leave one repo out: {a} - {b} [{measure}] ==")
    for repo in sorted({r["project"] for r in rows}):
        for g in GROUPS:
            d = list(paired_diffs(table, subset(rows, g, without=repo), a, b, measure).values())
            print(f"  without {repo:<13} {g:<5} {wilcoxon_line(d)}")


def report_weighted(table, rows, a="guided", b="plain", measure="primary"):
    """Robustness check: weight each function by its mutant count, so a function
    with 1 mutant (which can only score 0 or 100) counts for less."""
    print(f"\n== Mutant-weighted check: {a} - {b} [{measure}] ==")
    for g in GROUPS:
        diffs = paired_diffs(table, subset(rows, g), a, b, measure)
        pairs = [(d, function_mutants(table, fid)) for fid, d in diffs.items()]
        pairs = [(d, w) for d, w in pairs if w]
        if not pairs:
            print(f"  {g:<5} n=0")
            continue
        est, p = weighted_signflip([d for d, _ in pairs], [w for _, w in pairs])
        print(f"  {g:<5} n={len(pairs):<3} weighted mean diff={est:+6.2f}  p={p:.4f} (sign-flip)")


def report_rq2(records, table, rows):
    print("\n== RQ2: did the suites run? ==")
    print(f"  {'':<15}" + "".join(f"{s:>11}" for s in EXEC_STATUSES))
    for g in GROUPS:
        for cond in CONDITIONS:
            c = Counter(r["exec_status"] for r in records if r["group"] == g and r["condition"] == cond)
            print(f"  {g:<5} {cond:<9}" + "".join(f"{c.get(s, 0):>11}" for s in EXEC_STATUSES))

    # A failed test either reached its assertion, or broke before getting there
    print("\n  Failed tests by kind")
    for g in GROUPS:
        for cond in CONDITIONS:
            kinds = Counter()
            for r in records:
                if r["group"] == g and r["condition"] == cond:
                    kinds.update(r["kinds"])
            print(f"  {g:<5} {cond:<9}" + "".join(f"{k}={kinds[k]:<4} " for k in FAILURE_KINDS))

    # Paired test on how many of the 3 runs passed (0-3) for each function
    print("\n  Runs that passed (out of 3), paired per function")
    for a, b in PAIRS:
        for g in GROUPS:
            d = list(paired_diffs(table, subset(rows, g), a, b, "n_exec_ok").values())
            label = f"{a} - {b}"
            print(f"  {label:<17} {g:<5} mean diff={mean(d):+.2f}  {wilcoxon_line(d)}")


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--demo", action="store_true", help="run on made-up results")
    args = ap.parse_args()

    rows = load_sample()
    records = fake_records(rows) if args.demo else load_records(rows)
    table = combine_repeats(records)
    report_rq1(table, rows)
    report_per_repo(table, rows)
    report_loro(table, rows)
    report_weighted(table, rows)
    report_rq2(records, table, rows)


if __name__ == "__main__":
    main()