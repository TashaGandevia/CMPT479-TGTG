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
| 1. Hints | `hints.py` | why each function is hard to test | Planned |
| 2. Prompts | `build_prompts.py` | plain / generic / guided prompts | Planned |
| 3. Generate | `generate.py` | LLM-written test files | Planned |
| 4. Run tests | `run_tests.py` | did the tests run? (RQ2) | **Done** |
| 5. Mutation test | `run_stryker.py` | mutation score (RQ1) | Next |
| 6. Analyze | `analyze.py` | stats and tables | Planned |

## Key ideas

- **IDs, not names.** Each function has an ID like `preact-L1` (repo, low/high, number), because some names repeat. They depend on the sample's row order, so don't edit `data/tgtg_sample.csv`.
- **`repos.json`** holds what the pilot taught us about each repo (test runner, `import` vs `require`, mocking library, workarounds), so the scripts don't hard-code any repo.
- **One test file at a time.** Each run clears `repos/<repo>/tgtg-tests/` and copies in just the one test, so only our test runs.

## Stage 4: running tests

Runs one test file with the repo's own runner (Mocha, Jest or Vitest) and records what happened in `exec.json`:

| Result | Meaning |
|---|---|
| `all_pass` | every test passed |
| `some_fail` | at least one test failed |
| `load_error` | the file couldn't load (bad import, syntax error) |
| `timeout` / `crashed` | the run hung (more than 180 s) or died |

When a test fails, the script also records **why**: a failed **assertion** (the test ran and checked something) or an **execution error** (crash, timeout, broken setup). RQ2 is about that difference.

## How to use it

From `TGTG/`:

```bash
python3 pipeline/common.py                 # check the sample loads (96 IDs)
python3 pipeline/run_tests.py --selftest   # check results are categorised correctly
python3 pipeline/run_tests.py --pilot      # check the 6 pilot tests still pass
```

Run the last two after **any** change to the pipeline. The self-test uses deliberately broken tests in `pipeline/selftest/` to make sure each kind of failure is recognised.

## Tips

- Run from a separate terminal, not the IDE (IDE indexing slows Stryker down).
- Copy only the command, never the `CMPT479/TGTG >` prompt.
