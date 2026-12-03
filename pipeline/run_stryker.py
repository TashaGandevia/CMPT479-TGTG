"""Stage 5: mutation-test one test file with StrykerJS, limited to its function.

Builds the Stryker config from repos.json and the function's uid line range,
runs Stryker in the repo, and writes mutation.json (counts, score, scope check)
next to a copy of the config, the raw report and the log.

Usage (from TGTG/):
  python3 pipeline/run_stryker.py --id preact-L1 --test path/to/test.js --out runs/.../mutation.json
  python3 pipeline/run_stryker.py --pilot    # must reproduce the 6 pilot scores
  python3 pipeline/run_stryker.py --all      # every passing suite in runs/, skips finished ones
"""
import argparse
import csv
import json
import shutil
import sys
import time
from pathlib import Path
from run_tests import place_test, run_with_timeout
from common import (ALL_CONDITIONS, PILOT_SAMPLE, REPEATS, REPOS, RESULTS, ROOT, SAMPLE,
                    load_repo_config, load_sample, run_dir)

# Reuse the pilot's counting so scores are worked out exactly as before
sys.path.insert(0, str(ROOT / "pilot"))
from summarize_report import count_mutants, mutation_score  # noqa: E402

STRYKER_TIMEOUT_S = 1800
CONFIG_NAME = "stryker.tgtg.config.json"
# Stryker's message when our tests already fail on the unmutated code
DRY_RUN_FAILED = "failed tests in the initial test run"


def build_config(row, cfg, rel_test, report_rel):
    """Stryker config for one function, the same shape as the pilot configs."""
    conf = {
        "testRunner": cfg["runner"],
        "mutate": [f"{row['file']}:{row['start']}-{row['end']}"],
        "disableTypeChecks": False,
        "coverageAnalysis": "perTest",
        "reporters": ["clear-text", "json"],
        "jsonReporter": {"fileName": report_rel},
        "tempDirName": ".stryker-tmp",
    }
    if cfg["runner"] == "mocha":
        opts = {"spec": [rel_test]}
        if cfg.get("mocha_require"):
            opts["require"] = cfg["mocha_require"]
        if cfg.get("mocha_no_config"):
            opts["no-config"] = True
        conf["mochaOptions"] = opts
    elif cfg["runner"] == "jest":
        conf["jest"] = {
            "configFile": "jest.config.js",
            "config": {"testMatch": [f"<rootDir>/{rel_test}"], **cfg.get("jest_overrides", {})},
        }
    elif cfg["runner"] == "vitest":
        conf["vitest"] = {"configFile": "vitest.tgtg.config.mjs"}
    # Repo-specific workarounds from the pilot (prettier, webpack, svelte)
    if cfg.get("node_args"):
        conf["testRunnerNodeArgs"] = cfg["node_args"]
    if cfg.get("concurrency"):
        conf["concurrency"] = cfg["concurrency"]
    if cfg.get("stryker_plugins"):
        conf["plugins"] = cfg["stryker_plugins"]
    return conf


def scope_ok(lines_by_file, row):
    """True if every mutant is in the target file and inside the function's lines."""
    if len(lines_by_file) != 1:
        return False
    path, lines = next(iter(lines_by_file.items()))
    return path.endswith(row["file"]) and row["start"] <= min(lines) and max(lines) <= row["end"]


def run_one(fid, test_src, out_path, rows_by_id, configs):
    """Mutation-test one test file for function fid and write out_path (mutation.json)."""
    row = rows_by_id[fid]
    cfg = configs[row["project"]]
    repo_dir = REPOS / row["project"]
    out_path = Path(out_path)
    out_dir = out_path.parent
    out_dir.mkdir(parents=True, exist_ok=True)

    rel_test = place_test(repo_dir, test_src, fid)
    report_rel = f"reports/tgtg/{fid}.json"
    report = repo_dir / report_rel
    report.unlink(missing_ok=True)   # so an old report can't be mistaken for this run's

    conf = build_config(row, cfg, rel_test, report_rel)
    conf_text = json.dumps(conf, indent=2)
    (repo_dir / CONFIG_NAME).write_text(conf_text, encoding="utf-8")
    (out_dir / "stryker.config.json").write_text(conf_text, encoding="utf-8")

    start = time.monotonic()
    code, log, timed_out = run_with_timeout(
        ["./node_modules/.bin/stryker", "run", CONFIG_NAME], repo_dir, STRYKER_TIMEOUT_S)
    runtime = round(time.monotonic() - start, 1)
    (out_dir / "stryker.log").write_text(log or "", encoding="utf-8")

    result = {"id": fid, "repo": row["project"], "function": row["function"],
              "group": row["group"], "exit_code": code, "runtime_s": runtime,
              "mutants": 0, "killed": 0, "timeout": 0, "survived": 0,
              "no_coverage": 0, "errors": 0, "mutation_score": None, "scope_ok": None}

    if timed_out:
        status = "timeout"
    elif report.exists():
        shutil.copyfile(report, out_dir / "stryker_report.json")
        counts, lines_by_file = count_mutants(json.loads(report.read_text(encoding="utf-8")))
        score = mutation_score(counts)
        result.update(counts, mutants=sum(counts.values()),
                      mutation_score=None if score is None else round(score, 2),
                      scope_ok=scope_ok(lines_by_file, row))
        status = "scored"
    elif DRY_RUN_FAILED in (log or ""):
        status = "dry_run_failed"    # our tests fail on the original code: not a passing suite
    else:
        status = "error"             # anything else: check stryker.log

    result["status"] = status
    out_path.write_text(json.dumps(result, indent=2), encoding="utf-8")
    return result

def run_all(rows_by_id, configs):
    """Mutation-test every generated suite that passed stage 4. Skips finished ones."""
    for fid in rows_by_id:
        # Round 1's four conditions plus spec_hint (DECISIONS.md #17); finished suites are skipped below
        for cond in ALL_CONDITIONS:
            for rep in range(1, REPEATS + 1):
                d = run_dir(fid, cond, rep)
                exec_json, out = d / "exec.json", d / "mutation.json"
                if out.exists() or not exec_json.exists():
                    continue   # already done, or stage 4 hasn't run on it yet
                if json.loads(exec_json.read_text(encoding="utf-8"))["status"] != "all_pass":
                    continue   # only passing suites get a mutation score (option A)
                res = run_one(fid, d / "test.js", out, rows_by_id, configs)
                print(f"{fid:<18} {cond}-r{rep}  {res['status']:<15} score={res['mutation_score']}")


def pilot_check(rows_by_id, configs):
    """Re-run Stryker on the 6 pilot tests and compare with pilot/results.csv."""
    with open(ROOT / "pilot" / "results.csv", newline="", encoding="utf-8") as fh:
        pilots = list(csv.DictReader(fh))
    all_ok = True
    for p in pilots:
        fid = next(r["id"] for r in rows_by_id.values()
                   if r["project"] == p["repo"] and r["function"] == p["function"])
        test_src = ROOT / "pilot" / p["repo"] / f"{p['function']}.test.js"
        res = run_one(fid, test_src, RESULTS / "pilot_check" / fid / "mutation.json",
                      rows_by_id, configs)
        want_mutants, want_score = int(p["mutants"]), float(p["mutation_score"])
        got = res["mutation_score"]
        # Allow one mutant to flip (e.g. a borderline timeout); more than that is a real difference
        ok = (res["status"] == "scored" and res["scope_ok"] and res["mutants"] == want_mutants
              and got is not None and abs(got - want_score) <= 100 / want_mutants + 0.01)
        all_ok &= ok
        print(f"{fid:<18} {res['status']:<15} mutants={res['mutants']:<3} score={got} "
              f"(pilot {want_score})  scope_ok={res['scope_ok']}  {res['runtime_s']} s  "
              f"{'OK' if ok else 'MISMATCH'}")
    print("pilot check passed" if all_ok else "pilot check FAILED")


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pilot", action="store_true")
    ap.add_argument("--id")
    ap.add_argument("--test")
    ap.add_argument("--out")
    ap.add_argument("--all", action="store_true", help="mutation-test every passing suite in runs/")
    args = ap.parse_args()

    # The pilot check re-runs the 6 pilot tests, which come from the original sample
    rows_by_id = {r["id"]: r for r in load_sample(PILOT_SAMPLE if args.pilot else SAMPLE)}
    configs = load_repo_config()
    if args.pilot:
        pilot_check(rows_by_id, configs)
    elif args.all:
        run_all(rows_by_id, configs)
    elif args.id and args.test and args.out:
        res = run_one(args.id, args.test, args.out, rows_by_id, configs)
        print(f"{args.id}: {res['status']} score={res['mutation_score']} scope_ok={res['scope_ok']}")
    else:
        ap.error("use --pilot, --all, or all of --id, --test and --out")


if __name__ == "__main__":
    main()