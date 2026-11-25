# TGTG Pipeline

Notes for the team on the scripts that turn the 96 sampled functions into results.

## What it does

For each function, the pipeline writes tests three ways (plain, generic, guided), runs them, and mutation-tests them:

```
sample → hints → prompts → LLM writes tests → run tests → StrykerJS → analysis
                    ▲                              │            │
          committed before generation           RQ2          RQ1
```

That's 96 functions × 3 prompts = **288 test suites**.

## Why scripts instead of by hand

- **Too many to do by hand.** 288 suites across 6 repos and 3 test runners.
- **Same result for everyone.** Fixed settings, so any of us can re-run it.
- **Fair comparison.** Prompts are committed before any tests are generated, so nothing can be tweaked after seeing results.
- **Safe to re-run.** Each stage skips work that's already done, so a crash costs nothing.

## Stages

| Stage | Script | Output | Status |
|---|---|---|---|
| 1. Hints | `hints.py` | `data/hints.csv`: why each function is hard to test | **Done** |
| 2. Prompts | `build_prompts.py` | plain / generic / guided prompts | Blocked on #3 |
| 3. Generate | `generate.py` | LLM-written test files | Blocked on #1 |
| 4. Run tests | `run_tests.py` | `exec.json`: did the tests run? (RQ2) | **Done** for one file; `--all` next |
| 5. Mutation test | `run_stryker.py` | `mutation.json`: mutation score (RQ1) | **Done** (one file, `--all`, pilot check) |
| 6. Analyze | `analyze.py` | stats and tables | Skeleton (`--demo` works) |

## Key ideas

- **IDs, not names.** Each function has an ID like `preact-L1` (repo, low/high, number), because some names repeat. They depend on the sample's row order, so don't edit `data/tgtg_sample.csv`.
- **`repos.json`** holds what the pilot taught us about each repo (test runner, `import` vs `require`, mocking library, workarounds), so the scripts don't hard-code any repo.
- **One test file at a time.** Each run clears `repos/<repo>/tgtg-tests/` and copies in just the one test, so only our test runs.

## Where results go

Every generated suite gets its own folder:

```
runs/<id>/<condition>-r<rep>/      e.g. runs/preact-L1/guided-r2/
├── test.js                        ← the generated test (stage 3)
├── exec.json, exec.log            ← stage 4 (exec_raw.json is the runner's own output)
└── mutation.json                  ← stage 5, only for all_pass suites
    stryker.config.json, stryker.log, stryker_report.json
```

`generate.py` must save each test as `test.js` in this folder, because stages 4 and 5 look for that name.

`test.js`, `exec.json`, `mutation.json` and `stryker.config.json` are committed so the generated tests can be reproduced. Stryker reports, logs and `exec_raw.json` are in `.gitignore` because they're large and can be regenerated.

## Stage 1: hints

Applies the hint rule from `DECISIONS.md` #5 (below 0.5, at most 3, at least the weakest; ties broken alphabetically) and writes `data/hints.csv`: one row per function with the chosen dimensions, their scores and the exact hint text. Only the guided prompt uses it. The hint text describes barriers, never expected behaviour.

The CSV is committed and frozen with the prompts, so don't edit it by hand. Re-running the script gives the same file.

## Stage 4: running tests

Runs one test file with the repo's own runner (Mocha, Jest or Vitest) and records what happened in `exec.json`:

| Result | Meaning |
|---|---|
| `all_pass` | every test passed |
| `some_fail` | at least one test failed |
| `load_error` | the file couldn't load (bad import, syntax error) |
| `timeout` / `crashed` | the run hung (more than 180 s) or died |

When a test fails, the script also records **why**: a failed **assertion** (the test ran and checked something) or an **execution error** (crash, timeout, broken setup). RQ2 is about that difference.

## Stage 5: mutation testing

Mutates only the target function's lines and runs only our one test file. Results go in `mutation.json`:

| Status | Meaning |
|---|---|
| `scored` | Stryker ran; the score and mutant counts are recorded |
| `dry_run_failed` | our tests failed on the original code (usually flaky); counted as failed |
| `timeout` | took more than 30 minutes |
| `error` | anything else; check `stryker.log` |

`scope_ok` is true when every mutant is inside the function's lines. The analysis only uses `scored` results with `scope_ok` true.

`--all` only mutation-tests suites whose `exec.json` says `all_pass` (`DECISIONS.md` #11), and skips any that already have a `mutation.json`.

## Stage 6: analysis

Combines the 3 repeats (`DECISIONS.md` #8), then reports:
- **RQ1:** Wilcoxon signed-rank on guided − plain and guided − generic, per CTS group, for both the primary and the secondary measure; Mann–Whitney U for low vs. high
- **RQ2:** the `all_pass` rate per condition and group

`--demo` runs everything on made-up results. Still to do: per-repo results, leave-one-repo-out, effect sizes, and the breakdown of failure kinds.

## How to use it

From `TGTG/`:

```bash
python3 pipeline/common.py                  # check the sample loads (96 IDs)
python3 pipeline/hints.py --dry-run         # check the hint counts (writes nothing)
python3 pipeline/run_tests.py --selftest    # check results are categorised correctly
python3 pipeline/run_tests.py --pilot       # check the 6 pilot tests still pass
python3 pipeline/run_stryker.py --pilot     # check the 6 pilot mutation scores reproduce
python3 pipeline/analyze.py --demo          # check the analysis runs (fake data)
```

Run the self-test and both pilot checks after **any** change to the pipeline.

`analyze.py` needs `scipy` (`python3 -m pip install scipy`). Everything else uses only the standard library.

Run the last two after **any** change to the pipeline. The self-test uses deliberately broken tests in `pipeline/selftest/` to make sure each kind of failure is recognised.

## Tips

- Run from a separate terminal, not the IDE (IDE indexing slows Stryker down).
- Copy only the command, never the `CMPT479/TGTG >` prompt.
