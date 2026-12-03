"""Round 2 analysis (DECISIONS.md #17): RQ3 specificity and the time-gap check.

RQ3 (confirmatory, two-sided, Holm across the 4 tests): does a function-specific
hint beat the generic one? On the 54 functions with at least one barrier (LL+LH+HL):
  spec_hint - co_hint  and  spec_hint - plain,  on mutation score and execution success
Exploratory (no correction): backup mutation measure, per cell (HH = no-barrier
baseline), leave one repo out.

Time-gap check (rule fixed before generation): did the model change between rounds?
  - paired Wilcoxon on pass share, round 1 plain vs. plain generated now, 12 functions
  - binomial check for the 4 deep-run functions against their 100-run plain pass rate
  - mutation scores side by side, no test

analyze.py stays frozen (round 1); this script only imports its helpers so every
number is worked out the same way.

Usage (from TGTG/, no TGTG_RUNS: this reads runs/, runs_timegap/ and runs_deep/ itself):
  python3 pipeline/analyze_round2.py
"""
from collections import Counter
from statistics import mean

from scipy.stats import binomtest

from analyze import (ALPHA, EXEC_MEASURE, combine_repeats, fmt_p, holm, paired_diffs,
                     paired_line, paired_test, read_json, report_data_check, subset, suite_record)
from common import ALL_CONDITIONS, CELLS, ROOT, RUNS, load_sample

MAIN_RUNS = ROOT / "runs"
TIMEGAP_RUNS = ROOT / "runs_timegap"
DEEP_RUNS = ROOT / "runs_deep"
REPS, DEEP_REPS = 3, 100
DEEP_IDS = {"node-restify-LL2", "preact-LH2", "svelte-HH2", "webpack-HL3"}   # #16

# (label, condition, baseline) for RQ3
RQ3 = [("spec - co_hint", "spec_hint", "co_hint"),
       ("spec - plain", "spec_hint", "plain")]
MEASURES = [("primary", "mutation score"), (EXEC_MEASURE[0], "execution success")]


def has_barrier(row):
    # HH is the only cell with no C or O barrier
    return row["group"] != "HH"


def num(x):
    return "-" if x is None else f"{x:.1f}"


def load(rows, runs_root, conditions, reps):
    """Suite records for every generated suite under runs_root (same record as analyze.py)."""
    records = []
    for row in rows:
        for cond in conditions:
            for rep in range(1, reps + 1):
                d = runs_root / row["id"] / f"{cond}-r{rep}"
                if (d / "generation.json").exists():
                    records.append(suite_record(row, cond, rep, read_json(d / "exec.json"),
                                                read_json(d / "mutation.json")))
    return records


# ---------- RQ3 (confirmatory) ----------

def report_rq3(table, rows):
    print("\n== RQ3: specific vs. generic hint (confirmatory, Holm across the 4 tests) ==")
    print("  functions with at least one barrier (LL+LH+HL)")
    barrier = subset(rows, has_barrier)
    tests = []
    for measure, mlabel in MEASURES:
        for name, a, b in RQ3:
            diffs = list(paired_diffs(table, barrier, a, b, measure).values())
            tests.append((f"{name:<15} {mlabel:<18}", paired_test(diffs)))
    adjusted = holm([res["p"] for _, res in tests])
    for (name, res), adj in zip(tests, adjusted):
        print(f"  {name} {paired_line(res, adj, show_holm=True)}")


# ---------- exploratory ----------

def report_extras(table, rows):
    print("\n" + "-" * 30 + " exploratory (no correction) " + "-" * 30)
    barrier = subset(rows, has_barrier)

    print("\n== Backup mutation measure: failed runs count as 0, barrier functions ==")
    for name, a, b in RQ3:
        diffs = list(paired_diffs(table, barrier, a, b, "secondary").values())
        print(f"  {name:<15} {paired_line(paired_test(diffs))}")

    print("\n== Per cell (HH = no-barrier baseline) ==")
    for cell in CELLS:
        in_cell = subset(rows, lambda r, c=cell: r["group"] == c)
        for measure, mlabel in MEASURES:
            for name, a, b in RQ3:
                diffs = list(paired_diffs(table, in_cell, a, b, measure).values())
                print(f"  {cell:<3} {name:<15} {mlabel:<18} {paired_line(paired_test(diffs))}")

    print("\n== Leave one repo out, barrier functions ==")
    for repo in sorted({r["project"] for r in rows}):
        for measure, mlabel in MEASURES:
            for name, a, b in RQ3:
                diffs = list(paired_diffs(table, subset(rows, has_barrier, without=repo),
                                          a, b, measure).values())
                print(f"  without {repo:<13} {name:<15} {mlabel:<18} {paired_line(paired_test(diffs))}")


def report_cell_means(table, rows):
    """Descriptive: mean pass share / mean mutation score (functions with a value) per cell."""
    print("\n== Descriptive: pass share / mutation score, mean per cell ==")
    print(f"  {'cell':<5}" + "".join(f"{c:>18}" for c in ALL_CONDITIONS))
    for cell in CELLS:
        ids = [r["id"] for r in rows if r["group"] == cell]
        cols = []
        for c in ALL_CONDITIONS:
            share = mean(table[(i, c)]["exec_share"] for i in ids)
            scores = [table[(i, c)]["primary"] for i in ids if table[(i, c)]["primary"] is not None]
            cols.append(f"{share:.2f} / {num(mean(scores)) if scores else '-':>5}")
        print(f"  {cell:<5}" + "".join(f"{x:>18}" for x in cols))


# ---------- time-gap check ----------

def report_timegap(rows):
    print("\n== Time-gap check: round 1 plain vs. plain generated now (rule fixed in #17) ==")
    tg_rows = [r for r in rows if (TIMEGAP_RUNS / r["id"]).is_dir()]
    old = combine_repeats(load(tg_rows, MAIN_RUNS, ["plain"], REPS))
    new = combine_repeats(load(tg_rows, TIMEGAP_RUNS, ["plain"], REPS))

    # Put both rounds in one table under different names so paired_diffs can pair them
    table = {}
    for r in tg_rows:
        table[(r["id"], "round1")] = old[(r["id"], "plain")]
        table[(r["id"], "now")] = new[(r["id"], "plain")]
    wil = paired_test(list(paired_diffs(table, tg_rows, "now", "round1", "exec_share").values()))
    print(f"  pass share, now - round 1, {len(tg_rows)} functions: {paired_line(wil)}")

    # Per function; the 4 deep-run functions also get the binomial check
    flagged = []
    print(f"\n  {'function':<18}{'cell':<5}{'pass r1':>8}{'pass now':>9}"
          f"{'score r1':>10}{'score now':>10}   deep plain (100 runs)")
    for r in tg_rows:
        o, n = table[(r["id"], "round1")], table[(r["id"], "now")]
        line = (f"  {r['id']:<18}{r['group']:<5}{o['n_exec_ok']:>6}/3{n['n_exec_ok']:>7}/3"
                f"{num(o['primary']):>10}{num(n['primary']):>10}")
        if r["id"] in DEEP_IDS:
            deep = load([r], DEEP_RUNS, ["plain"], DEEP_REPS)
            k = sum(x["exec_status"] == "all_pass" for x in deep)
            p = binomtest(n["n_exec_ok"], REPS, k / len(deep)).pvalue
            flag = p < ALPHA
            if flag:
                flagged.append(r["id"])
            line += f"   {k}/{len(deep)} pass, binomial {fmt_p(p)}{'  FLAG' if flag else ''}"
        print(line)

    changed = (wil["p"] is not None and wil["p"] < ALPHA) or flagged
    print("\n  Verdict (#17): " + ("possible change: report RQ3 as possibly affected by the time gap"
                                   if changed else "no change detected"))


def main():
    if RUNS != MAIN_RUNS:
        raise SystemExit("run without TGTG_RUNS: this script reads runs/, runs_timegap/ and runs_deep/ itself")

    rows = load_sample()
    records = load(rows, MAIN_RUNS, ALL_CONDITIONS, REPS)

    # Every function needs all 3 runs in all 5 conditions, or the pairing is off
    counts = Counter((r["id"], r["condition"]) for r in records)
    short = [(row["id"], c) for row in rows for c in ALL_CONDITIONS if counts[(row["id"], c)] != REPS]
    if short:
        raise SystemExit(f"{len(short)} function/condition pairs don't have {REPS} suites, e.g. {short[:3]}")

    print("spec_hint only:")
    report_data_check([r for r in records if r["condition"] == "spec_hint"])
    table = combine_repeats(records)

    print(f"\nAll tests two-sided, alpha={ALPHA}. * = significant after Holm.")
    report_rq3(table, rows)
    report_extras(table, rows)
    report_cell_means(table, rows)
    report_timegap(rows)


if __name__ == "__main__":
    main()