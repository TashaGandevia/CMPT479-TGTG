"""Deep-repeat check (exploratory, DECISIONS #16): many runs on a few functions.

The main study gets 3 runs per function and condition, so a function's value can
swing just from which 3 tests the model happened to write. Here we look at each
function in the deep run on its own:
  - pass rate: does a hint change how often the suite passes? (Fisher's exact test)
  - mutation score of passing suites: does a hint shift it? (Mann-Whitney U)
  - 3-run check: drawing 3 runs at random, how often does hint minus plain point
    the same way as it does with all the runs?

Each function is analyzed on its own, so this says nothing about other functions.
It's a robustness check on the main results, not a new RQ.

Usage (from TGTG/):
  TGTG_RUNS=runs_deep TGTG_REPEATS=100 python3 pipeline/analyze_deep.py
"""
import math
import random
from statistics import mean, median

from scipy.stats import fisher_exact

from analyze import fmt_p, holm, read_json, suite_record, unpaired_test
from common import CONDITIONS, REPEATS, ROOT, RUNS, load_sample

MAIN_RUNS, MAIN_REPEATS = ROOT / "runs", 3   # the frozen main study, shown for comparison
HINTS = ["c_hint", "o_hint", "co_hint"]
N_DRAWS = 10000   # bootstrap resamples, and random 3-run draws
SEED = 479


# ---------- loading ----------

def load_runs(row, runs_root, reps):
    """{condition: [suite records]} for one function. Only suites that were generated count."""
    out = {}
    for cond in CONDITIONS:
        out[cond] = []
        for rep in range(1, reps + 1):
            d = runs_root / row["id"] / f"{cond}-r{rep}"
            if (d / "generation.json").exists():
                out[cond].append(suite_record(row, cond, rep, read_json(d / "exec.json"),
                                              read_json(d / "mutation.json")))
    return out


def exec_ok(recs):
    # Same as RQ2: a suite "runs" if every test passed in stage 4
    return sum(r["exec_status"] == "all_pass" for r in recs)


def scores(recs):
    # Same as RQ1 (#8): only suites Stryker scored inside the function's lines
    return [r["score"] for r in recs if r["passed"]]


def num(x):
    return "-" if x is None else f"{x:.1f}"


# ---------- stats helpers ----------

def wilson(k, n, z=1.96):
    """Proportion with a 95% Wilson interval (behaves well near 0 and 1)."""
    p = k / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return p, centre - half, centre + half


def newcombe(k1, n1, k2, n2):
    """Difference of two proportions with a 95% CI (Newcombe's method, built from Wilson)."""
    p1, l1, u1 = wilson(k1, n1)
    p2, l2, u2 = wilson(k2, n2)
    d = p1 - p2
    return d, d - math.sqrt((p1 - l1) ** 2 + (u2 - p2) ** 2), d + math.sqrt((u1 - p1) ** 2 + (p2 - l2) ** 2)


def boot_mean_diff(x, y, rng):
    """Percentile bootstrap 95% CI for mean(x) - mean(y)."""
    diffs = sorted(mean(rng.choices(x, k=len(x))) - mean(rng.choices(y, k=len(y)))
                   for _ in range(N_DRAWS))
    return diffs[int(0.025 * N_DRAWS)], diffs[int(0.975 * N_DRAWS) - 1]


def clean_p(p):
    # Mann-Whitney gives nan when every score is identical (e.g. all 100); treat as no test
    return None if p is None or math.isnan(p) else p


def three_run_check(hint_recs, plain_recs, full_diff, value, rng):
    """Draw 3 runs per condition many times, like the main study did, and count how
    often the 3-run difference has the same sign as the all-runs difference.
    Ties count as "not the same". value() turns 3 records into a number, or None."""
    if full_diff == 0:
        return None
    same = missing = 0
    for _ in range(N_DRAWS):
        a, b = value(rng.sample(hint_recs, 3)), value(rng.sample(plain_recs, 3))
        if a is None or b is None:
            missing += 1
        elif a != b and (a > b) == (full_diff > 0):
            same += 1
    return same / N_DRAWS, missing / N_DRAWS


def agree_txt(check):
    if check is None:
        return "-"
    same, missing = check
    return f"{same:.0%} same sign" + (f" ({missing:.0%} of draws had no score)" if missing else "")


# ---------- report ----------

def report_function(row, rng):
    deep = load_runs(row, RUNS, REPEATS)
    main = load_runs(row, MAIN_RUNS, MAIN_REPEATS)
    mutants = max((r["mutants"] for recs in deep.values() for r in recs if r["mutants"]), default=None)
    print(f"\n== {row['id']}: {row['function']} ({row['project']}, cell {row['group']}, "
          f"{mutants} mutants) ==")

    if min(len(recs) for recs in deep.values()) < 3:
        print("  skipped: fewer than 3 generated suites in some condition")
        return
    pending = sum(r["exec_status"] == "missing" or (r["exec_status"] == "all_pass" and r["mut_status"] is None)
                  for recs in deep.values() for r in recs)
    if pending:
        print(f"  WARNING: {pending} suites still need stage 4 or 5. Finish run_tests/run_stryker --all first.")

    # Per condition: how often suites pass, then the scores of the ones that did
    print(f"  {'condition':<9} {'runs':>4}  {'pass rate [95% CI]':<20} {'scored':>6} {'mean':>6} "
          f"{'median':>6}   main study (3 runs)")
    for cond in CONDITIONS:
        recs, s = deep[cond], scores(deep[cond])
        p, lo, hi = wilson(exec_ok(recs), len(recs))
        rate = f"{p:.2f} [{lo:.2f}, {hi:.2f}]"
        m, ms = main[cond], scores(main[cond])
        main_txt = f"pass {exec_ok(m)}/{len(m)}, score {num(mean(ms) if ms else None)}"
        print(f"  {cond:<9} {len(recs):>4}  {rate:<20} {len(s):>6} {num(mean(s) if s else None):>6} "
              f"{num(median(s) if s else None):>6}   {main_txt}")

    # Each hint vs. plain, on this one function
    plain, results = deep["plain"], []
    for hint in HINTS:
        h = deep[hint]
        k1, n1, k2, n2 = exec_ok(h), len(h), exec_ok(plain), len(plain)
        res = {"hint": hint, "exec": newcombe(k1, n1, k2, n2),
               "p_exec": fisher_exact([[k1, n1 - k1], [k2, n2 - k2]])[1],
               "score": None, "p_score": None, "r": None}
        sx, sy = scores(h), scores(plain)
        if sx and sy:
            mw = unpaired_test(sx, sy)
            res.update(score=(mean(sx) - mean(sy), *boot_mean_diff(sx, sy, rng)),
                       p_score=clean_p(mw["p"]), r=mw["r"])
        results.append(res)
    for key in ("p_exec", "p_score"):
        for res, adj in zip(results, holm([r[key] for r in results])):
            res[key + "_holm"] = adj

    print(f"\n  {'vs plain':<8}  {'pass-rate diff [95% CI]':<24} {'Fisher':<8} {'Holm':<8}  "
          f"{'score diff [95% CI]':<24} {'MW':<8} {'Holm':<8} {'r':>5}")
    for res in results:
        d, lo, hi = res["exec"]
        exec_txt = f"{d:+.2f} [{lo:+.2f}, {hi:+.2f}]"
        if res["score"]:
            sd, slo, shi = res["score"]
            score_txt, r_txt = f"{sd:+.1f} [{slo:+.1f}, {shi:+.1f}]", f"{res['r']:+.2f}"
        else:
            score_txt, r_txt = "- (no passing suites)", "-"
        print(f"  {res['hint']:<8}  {exec_txt:<24} {fmt_p(res['p_exec'])} {fmt_p(res['p_exec_holm'])}  "
              f"{score_txt:<24} {fmt_p(res['p_score'])} {fmt_p(res['p_score_holm'])} {r_txt:>5}")

    # Would the main study's 3 runs have pointed the same way as all the runs?
    print(f"\n  3-run check ({N_DRAWS:,} random draws of 3 runs per condition):")
    for res in results:
        h = deep[res["hint"]]
        e = three_run_check(h, plain, res["exec"][0], lambda recs: exec_ok(recs) / 3, rng)
        s = (three_run_check(h, plain, res["score"][0],
                             lambda recs: mean(scores(recs)) if scores(recs) else None, rng)
             if res["score"] else None)
        print(f"  {res['hint']:<8}  pass rate: {agree_txt(e)}   score: {agree_txt(s)}")


def main():
    if RUNS == MAIN_RUNS:
        raise SystemExit("This is for the deep run only. Run it as:\n"
                         "  TGTG_RUNS=runs_deep TGTG_REPEATS=100 python3 pipeline/analyze_deep.py")
    rows = [r for r in load_sample() if (RUNS / r["id"]).is_dir()]
    if not rows:
        raise SystemExit(f"no function folders in {RUNS.relative_to(ROOT)}/ yet")
    print(f"Deep-repeat check (exploratory, DECISIONS #16): {RUNS.relative_to(ROOT)}/, "
          f"up to {REPEATS} runs per condition")
    print("Each function on its own. Two-sided; Holm across the 3 hints, per function and measure.")
    rng = random.Random(SEED)
    for row in rows:
        report_function(row, rng)


if __name__ == "__main__":
    main()