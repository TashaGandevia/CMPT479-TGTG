"""Turn exec.json + mutation.json into the RQ1 and RQ2 numbers.

Skeleton: loading, combining repeats and the main tests are wired up.
--demo runs everything on made-up results so the team can check it before
real runs exist.

Usage (from TGTG/):
  python3 pipeline/analyze.py --demo   # fake results, reads nothing
  python3 pipeline/analyze.py          # real results from runs/
"""
import argparse
import json
import random
from statistics import mean, median

from scipy.stats import mannwhitneyu, wilcoxon

from common import CONDITIONS, REPEATS, load_sample, run_dir

# guided vs plain is the main comparison; guided vs generic checks the effect
# isn't just from a longer prompt
PAIRS = [("guided", "plain"), ("guided", "generic")]
GROUPS = ["low", "high"]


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
        for cond in CONDITIONS:
            boost = 8 if cond == "guided" else 0
            for rep in range(1, REPEATS + 1):
                passed = rng.random() < (0.75 if cond == "guided" else 0.65)
                score = min(100.0, max(0.0, rng.gauss(65 + boost, 15)))
                records.append({"id": row["id"], "repo": row["project"], "group": row["group"],
                                "condition": cond, "rep": rep,
                                "exec_status": "all_pass" if passed else "some_fail",
                                "passed": passed, "score": round(score, 2) if passed else None})
    return records


def combine_repeats(records):
    """DECISIONS #8: mean over passing runs (primary), and failed = 0 (secondary)."""
    by_key = {}
    for r in records:
        by_key.setdefault((r["id"], r["condition"]), []).append(r)
    table = {}
    for key, runs in by_key.items():
        scores = [r["score"] for r in runs if r["passed"]]
        table[key] = {"n_pass": len(scores),
                      "primary": mean(scores) if scores else None,
                      "secondary": mean(r["score"] if r["passed"] else 0.0 for r in runs)}
    return table


def paired_diffs(table, rows, a, b, measure):
    """a minus b for each function, only where both sides have a value."""
    diffs = []
    for row in rows:
        x, y = table[(row["id"], a)][measure], table[(row["id"], b)][measure]
        if x is not None and y is not None:
            diffs.append(x - y)
    return diffs


def wilcoxon_line(diffs):
    if not diffs or all(d == 0 for d in diffs):
        return f"n={len(diffs):<3} no non-zero differences, can't test"
    return f"n={len(diffs):<3} median diff={median(diffs):+6.2f}  p={wilcoxon(diffs).pvalue:.4f}"


def report_rq1(table, rows):
    print("\n== RQ1: mutation score ==")
    for measure in ("primary", "secondary"):
        for a, b in PAIRS:
            print(f"\n[{measure}] {a} - {b}")
            diffs = {}
            for g in GROUPS:
                diffs[g] = paired_diffs(table, [r for r in rows if r["group"] == g], a, b, measure)
                print(f"  {g:<5} {wilcoxon_line(diffs[g])}")
            # Does the effect differ between low- and high-CTS functions?
            if diffs["low"] and diffs["high"]:
                print(f"  low vs high (Mann-Whitney U): p={mannwhitneyu(diffs['low'], diffs['high']).pvalue:.4f}")
    # TODO: per-repo medians, leave-one-repo-out, effect sizes


def report_rq2(records):
    print("\n== RQ2: did the suites run? ==")
    for g in GROUPS:
        for cond in CONDITIONS:
            runs = [r for r in records if r["group"] == g and r["condition"] == cond]
            ok = sum(r["exec_status"] == "all_pass" for r in runs)
            print(f"  {g:<5} {cond:<8} all_pass {ok}/{len(runs)} ({100 * ok / len(runs):.0f}%)")
    # TODO: failure breakdown (assertion vs runtime vs load_error vs truncated)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--demo", action="store_true", help="run on made-up results")
    args = ap.parse_args()

    rows = load_sample()
    records = fake_records(rows) if args.demo else load_records(rows)
    table = combine_repeats(records)
    report_rq1(table, rows)
    report_rq2(records)


if __name__ == "__main__":
    main()