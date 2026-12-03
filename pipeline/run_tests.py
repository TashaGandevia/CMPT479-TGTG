"""Stage 4: run one test file in its repo and record whether it executed.

Places the file as repos/<repo>/tgtg-tests/<id>.test.js (removing any other
*.test.js there), runs it with the repo's own runner under a time limit, and
writes exec.json with the same fields for every runner.

Usage (from TGTG/):
  python3 pipeline/run_tests.py --id node-restify-L2 --test path/to/test.js --out runs/.../exec.json
  python3 pipeline/run_tests.py --pilot     # re-runs the 6 pilot tests as a check
"""
import argparse
import csv
import json
import os
import shutil
import signal
import subprocess
import time
from pathlib import Path

from common import ALL_CONDITIONS, REPEATS, REPOS, RESULTS, ROOT, PILOT_SAMPLE, SAMPLE, load_repo_config, load_sample, run_dir

TEST_DIR = "tgtg-tests"
TIMEOUT_S = 180
MOCHA_JSON = Path(__file__).resolve().parent / "mocha_json.cjs"
# No colour codes or interactive mode in the runner output
ENV = {**os.environ, "CI": "1", "FORCE_COLOR": "0", "NO_COLOR": "1"}


def place_test(repo_dir, test_src, fid):
    """Leave exactly one test file in tgtg-tests/, so the runners pick up only ours."""
    folder = repo_dir / TEST_DIR
    folder.mkdir(exist_ok=True)
    for old in folder.glob("*.test.js"):
        old.unlink()
    dest = folder / f"{fid}.test.js"
    shutil.copyfile(test_src, dest)
    return dest.relative_to(repo_dir).as_posix()


def build_command(cfg, rel_test, raw_out):
    """The command for the repo's runner, writing JSON results to raw_out."""
    if cfg["runner"] == "mocha":
        return ["node", str(MOCHA_JSON), rel_test, str(raw_out), *cfg.get("mocha_require", [])]
    if cfg["runner"] == "jest":
        # Same Node flags and Jest config as run_stryker.py, so stage 4 and stage 5
        # run a suite the same way (prettier needs both; see pilot/README.md)
        cmd = ["node", *cfg.get("node_args", []), "node_modules/jest-cli/bin/jest.js",
               "--ci", "--forceExit", "--testMatch", f"<rootDir>/{rel_test}",
               "--json", f"--outputFile={raw_out}"]
        if cfg.get("jest_config"):
            cmd += ["--config", cfg["jest_config"]]
        return cmd
    if cfg["runner"] == "vitest":
        return ["./node_modules/.bin/vitest", "run", rel_test, "--config", "vitest.tgtg.config.mjs",
                "--reporter=json", f"--outputFile={raw_out}"]
    raise ValueError(f"unknown runner {cfg['runner']!r}")


def run_with_timeout(cmd, cwd, timeout=TIMEOUT_S):
    """Run cmd; on timeout kill its whole process group (Jest/Vitest start workers)."""
    proc = subprocess.Popen(cmd, cwd=cwd, env=ENV, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, start_new_session=True)
    try:
        log, _ = proc.communicate(timeout=timeout)
        return proc.returncode, log, False
    except subprocess.TimeoutExpired:
        os.killpg(proc.pid, signal.SIGKILL)
        log, _ = proc.communicate()
        return None, log, True


def from_jest_like(data):
    """Jest and Vitest JSON share this shape: testResults[].assertionResults[]."""
    tests, load_error, suite_error = [], None, None
    for f in data.get("testResults", []):
        for a in f.get("assertionResults", []):
            status = a.get("status")
            tests.append({
                "title": a.get("fullName") or a.get("title"),
                # skipped / todo / pending all count as "pending"
                "status": status if status in ("passed", "failed") else "pending",
                "message": "\n".join(a.get("failureMessages") or [])[:2000],
            })
        if f.get("status") == "failed":
            msg = (f.get("message") or "")[:2000]
            if not f.get("assertionResults"):
                load_error = msg      # file failed before any test ran
            elif all(a.get("status") != "failed" for a in f["assertionResults"]):
                suite_error = msg     # tests passed but the file still failed (e.g. afterAll)
    return tests, load_error, suite_error

# RQ2: a failed test either reached its assertion (and the assertion failed),
# or broke before getting there. Only the error's first line is checked, so
# stack frames can't cause false matches.
ASSERTION_MARKERS = ("AssertionError", "ERR_ASSERTION", "AssertError", "expect(")
# Vitest 3 replaces its "Test timed out" message with "Error: STACK_TRACE_ERROR"
# in the JSON report; it only appears for timeouts, so it's safe to match on
TIMEOUT_MARKERS = ("Timeout of", "Exceeded timeout", "timed out in", "STACK_TRACE_ERROR")
FAILURE_FIELDS = {"assertion": "assertion_failures", "runtime": "runtime_errors",
                  "test_timeout": "test_timeouts", "hook": "hook_failures"}


def classify_failure(test):
    """Why a failed test failed: assertion, test_timeout, hook or runtime."""
    if test.get("hook"):
        return "hook"
    text = " ".join(filter(None, [test.get("errorName"), test.get("message")]))
    head = text.splitlines()[0] if text else ""
    if any(m in head for m in TIMEOUT_MARKERS):
        return "test_timeout"
    if any(m in head for m in ASSERTION_MARKERS):
        return "assertion"
    return "runtime"

def summarize(runner, raw_path, timed_out):
    """Turn the runner's raw JSON into our fields and one status."""
    # timeout/crashed have no results file, but still need zero counts
    # so every exec.json has the same fields
    zero_kinds = {field: 0 for field in FAILURE_FIELDS.values()}
    base = {"tests": [], "passed": 0, "failed": 0, "pending": 0, **zero_kinds,
            "load_error": None, "suite_error": None}
    if timed_out:
        return {**base, "status": "timeout"}
    if not raw_path.exists():
        return {**base, "status": "crashed"}   # runner died before writing results
    data = json.loads(raw_path.read_text(encoding="utf-8"))
    if runner == "mocha":
        tests, load_error, suite_error = data["tests"], data["loadError"], None
    else:
        tests, load_error, suite_error = from_jest_like(data)

    counts = {s: sum(t["status"] == s for t in tests) for s in ("passed", "failed", "pending")}
    kinds = dict(zero_kinds)
    for t in tests:
        if t["status"] == "failed":
            t["failure_kind"] = classify_failure(t)
            kinds[FAILURE_FIELDS[t["failure_kind"]]] += 1

    if load_error and not counts["passed"] and not counts["failed"]:
        status = "load_error"
    elif counts["failed"] or suite_error:
        status = "some_fail"
    elif counts["passed"] == 0:
        status = "no_tests"
    else:
        status = "all_pass"
    return {"status": status, **counts, **kinds, "tests": tests,
            "load_error": load_error, "suite_error": suite_error}

def run_one(fid, test_src, out_path, rows_by_id, configs):
    """Run one test file for function fid and write out_path (exec.json)."""
    row = rows_by_id[fid]
    cfg = configs[row["project"]]
    repo_dir = REPOS / row["project"]
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    raw = (out_path.parent / "exec_raw.json").resolve()
    raw.unlink(missing_ok=True)

    rel_test = place_test(repo_dir, test_src, fid)
    start = time.monotonic()
    code, log, timed_out = run_with_timeout(build_command(cfg, rel_test, raw), repo_dir)
    runtime = round(time.monotonic() - start, 1)

    result = {"id": fid, "repo": row["project"], "function": row["function"],
              "runner": cfg["runner"], "exit_code": code, "runtime_s": runtime,
              **summarize(cfg["runner"], raw, timed_out)}
    out_path.write_text(json.dumps(result, indent=2), encoding="utf-8")
    (out_path.parent / "exec.log").write_text(log or "", encoding="utf-8")
    return result

def empty_result(fid, row, cfg, status):
    """The same fields as a real exec.json, with zero counts, for suites we don't run."""
    zero_kinds = {field: 0 for field in FAILURE_FIELDS.values()}
    return {"id": fid, "repo": row["project"], "function": row["function"],
            "runner": cfg["runner"], "exit_code": None, "runtime_s": 0.0, "status": status,
            "tests": [], "passed": 0, "failed": 0, "pending": 0, **zero_kinds,
            "load_error": None, "suite_error": None}


def run_all(rows_by_id, configs):
    """Run every generated test that doesn't have an exec.json yet."""
    counts = {}
    for fid, row in rows_by_id.items():
        cfg = configs[row["project"]]
        # Round 1's four conditions plus spec_hint (DECISIONS.md #17); finished suites are skipped below
        for cond in ALL_CONDITIONS:
            for rep in range(1, REPEATS + 1):
                d = run_dir(fid, cond, rep)
                test, out = d / "test.js", d / "exec.json"
                if out.exists() or not test.exists():
                    continue   # already done, or not generated yet
                gen = d / "generation.json"
                gen_status = json.loads(gen.read_text(encoding="utf-8")).get("status") if gen.exists() else None
                if gen_status in ("truncated", "refused", "no_code"):
                    # DECISIONS #2: cut-off, refused or code-less responses count as failed suites and aren't run
                    res = empty_result(fid, row, cfg, gen_status)
                    out.write_text(json.dumps(res, indent=2), encoding="utf-8")
                else:
                    res = run_one(fid, test, out, rows_by_id, configs)
                counts[res["status"]] = counts.get(res["status"], 0) + 1
                print(f"{fid:<18} {cond}-r{rep}  {res['status']}")
    print("summary:", counts or "nothing to run")

def pilot_check(rows_by_id, configs):
    """Re-run the 6 hand-written pilot tests; all should come out all_pass."""
    with open(ROOT / "pilot" / "results.csv", newline="", encoding="utf-8") as fh:
        pilots = list(csv.DictReader(fh))
    for p in pilots:
        fid = next(r["id"] for r in rows_by_id.values()
                   if r["project"] == p["repo"] and r["function"] == p["function"])
        test_src = ROOT / "pilot" / p["repo"] / f"{p['function']}.test.js"
        res = run_one(fid, test_src, RESULTS / "pilot_check" / fid / "exec.json", rows_by_id, configs)
        print(f"{fid:<18} {res['status']:<10} passed={res['passed']:<3} "
              f"failed={res['failed']:<3} {res['runtime_s']} s")

SELFTEST = Path(__file__).resolve().parent / "selftest"
# (fixture, id that picks the repo/runner, expected status,
#  expected (passed, assertion, runtime, test_timeout))
SELFTEST_CASES = [
    ("mocha_mixed.test.js",      "node-restify-L2", "some_fail",  (1, 1, 1, 1)),
    ("mocha_badimport.test.js",  "node-restify-L2", "load_error", (0, 0, 0, 0)),
    ("jest_mixed.test.js",       "webpack-L2",      "some_fail",  (1, 1, 1, 1)),
    ("jest_badimport.test.js",   "webpack-L2",      "load_error", (0, 0, 0, 0)),
    ("vitest_mixed.test.js",     "preact-L1",       "some_fail",  (1, 1, 1, 1)),
    ("vitest_badimport.test.js", "preact-L1",       "load_error", (0, 0, 0, 0)),
    ("vitest_mixed.test.js",     "svelte-L6",       "some_fail",  (1, 1, 1, 1)),
]


def self_check(rows_by_id, configs):
    """Run deliberately broken tests and check each lands in the right category."""
    all_ok = True
    for fixture, fid, want_status, want_counts in SELFTEST_CASES:
        # include the repo, since one fixture can run in more than one repo
        name = f"{fixture.removesuffix('.test.js')}-{rows_by_id[fid]['project']}"
        res = run_one(fid, SELFTEST / fixture, RESULTS / "selftest" / name / "exec.json",
                      rows_by_id, configs)
        got = (res["passed"], res["assertion_failures"], res["runtime_errors"], res["test_timeouts"])
        ok = res["status"] == want_status and got == want_counts
        all_ok &= ok
        print(f"{name:<30} {res['status']:<10} pass/assert/runtime/timeout={got}  "
              f"{'OK' if ok else 'MISMATCH, expected ' + want_status + ' ' + str(want_counts)}")
    print("self-test passed" if all_ok else "self-test FAILED")

def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pilot", action="store_true")
    ap.add_argument("--id")
    ap.add_argument("--test")
    ap.add_argument("--out")
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--all", action="store_true", help="run every generated test in runs/")
    args = ap.parse_args()

    # The pilot and self-test checks test the harness, not the experiment, so they
    # keep using the original sample, where the 6 pilot functions and their IDs live.
    sample_path = PILOT_SAMPLE if (args.selftest or args.pilot) else SAMPLE
    rows_by_id = {r["id"]: r for r in load_sample(sample_path)}
    configs = load_repo_config()
    if args.selftest:
        self_check(rows_by_id, configs)
    elif args.pilot:
        pilot_check(rows_by_id, configs)
    elif args.all:
        run_all(rows_by_id, configs)
    elif args.id and args.test and args.out:
        res = run_one(args.id, args.test, args.out, rows_by_id, configs)
        print(f"{args.id}: {res['status']} (passed={res['passed']}, failed={res['failed']})")
    else:
        ap.error("use --pilot, --selftest, --all, or all of --id, --test and --out")

if __name__ == "__main__":
    main()