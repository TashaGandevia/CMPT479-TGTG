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

from common import REPOS, RESULTS, ROOT, load_repo_config, load_sample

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
        return ["node", "node_modules/jest-cli/bin/jest.js", "--ci", "--forceExit",
                "--testMatch", f"<rootDir>/{rel_test}", "--json", f"--outputFile={raw_out}"]
    if cfg["runner"] == "vitest":
        return ["./node_modules/.bin/vitest", "run", rel_test, "--config", "vitest.tgtg.config.mjs",
                "--reporter=json", f"--outputFile={raw_out}"]
    raise ValueError(f"unknown runner {cfg['runner']!r}")


def run_with_timeout(cmd, cwd):
    """Run cmd; on timeout kill its whole process group (Jest/Vitest start workers)."""
    proc = subprocess.Popen(cmd, cwd=cwd, env=ENV, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, start_new_session=True)
    try:
        log, _ = proc.communicate(timeout=TIMEOUT_S)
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


def summarize(runner, raw_path, timed_out):
    """Turn the runner's raw JSON into our fields and one status."""
    # timeout/crashed have no results file, but still need zero counts
    # so every exec.json has the same fields
    base = {"tests": [], "passed": 0, "failed": 0, "pending": 0,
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
    if load_error and not counts["passed"] and not counts["failed"]:
        status = "load_error"
    elif counts["failed"] or suite_error:
        status = "some_fail"
    elif counts["passed"] == 0:
        status = "no_tests"
    else:
        status = "all_pass"
    return {"status": status, **counts, "tests": tests,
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


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pilot", action="store_true")
    ap.add_argument("--id")
    ap.add_argument("--test")
    ap.add_argument("--out")
    args = ap.parse_args()

    rows_by_id = {r["id"]: r for r in load_sample()}
    configs = load_repo_config()
    if args.pilot:
        pilot_check(rows_by_id, configs)
    elif args.id and args.test and args.out:
        res = run_one(args.id, args.test, args.out, rows_by_id, configs)
        print(f"{args.id}: {res['status']} (passed={res['passed']}, failed={res['failed']})")
    else:
        ap.error("use --pilot, or all of --id, --test and --out")


if __name__ == "__main__":
    main()