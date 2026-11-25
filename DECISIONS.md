# Decisions

This file tracks the methodology decisions for TGTG. The goal is to lock everything in **before** we generate any tests, so the results can't influence our choices (and so we can point to this file if anyone asks).

Decisions are frozen when the prompts are committed and generation starts (planned **Nov 25th**). 
Until then, #1, #3, #11 and #12 are **Tentative** and open to objections.

**Status key:**

| Status | Meaning |
|---|---|
| **Tentative** | We've agreed for now, but it can still change before the freeze |
| **Proposed** | A suggestion that hasn't been agreed yet |
| **Waiting** | Depends on someone outside the team (e.g. the instructor) |
| **Final** | Frozen. Changes need a change-log entry and can't happen after generation starts |

## Earlier decisions (from the proposal and pilot)

These came out of the proposal and the pilot. Nobody objected, so they're Final.

| Decision | Current choice | Status    | Date |
|---|---|-----------|---|
| Repositories | 6 (prettier, parcel, svelte, webpack, node-restify, preact) | Final     | Nov 6 |
| Sample | 96 functions, 8 low + 8 high per repo, seed 479 | Final | Nov 6 |
| Few-mutant functions | Keep them in the sample; report mutant counts; weighted robustness check | Final | Nov 6 |
| Stryker configs | One per repo, based on the pilot configs | Final | Nov 8 |
| Mutation scope | Only the target function's line range, only the generated test file | Final | Proposal |
| Comparison rule | Primary: functions where both conditions pass. Secondary: failed = 0 | Final | Proposal |


## 1. Which LLM(s)?
### Status: Tentative

| Option | Pros | Cons |
|---|---|---|
| **A. One commercial model** | Simple and strong; reflects what people actually use | Results are tied to one model; costs money |
| **B. One commercial + one open-weight model** | Stronger findings if both agree; anyone can rerun the open model | Double the runs and more setup |
| **C. Open-weight only** | Free and fully reproducible | Probably weaker tests; less like real-world use |

| Name | Preference | Why |
|---|---|---|
| Colin | A | Within the timeframe given, commercial models are not only easier to test, but significantly more accessible and relatable for the audience of the paper |
| Tasha | A with B as a stretch | Two models would be better for comparisons but it's also a lot more work with such a tight timeline |
| Gurleen | | |

**Agreed choice:** A

**Model ID + date:** `claude-sonnet-5-5`, chosen Nov 25, 2026. It replaced `claude-opus-5-5` the same day, before any generation, because of cost: we're paying for the API ourselves, and Sonnet 5.5 costs half as much per token.

- **Sent through the Message Batches API:** 50% cheaper, results within 24 hours. Same model, prompts and settings; only how the requests are sent is different.
- **Effort** is set explicitly to `high` in every request (the default for this model, written out so it can't drift).
- **Thinking** is adaptive (the default). It can't be turned off with `disabled`, and its tokens count toward `max_tokens` (see #2).
- **No temperature:** the API rejects non-default sampling values on this model.
- **No fallback to another model:** if the model refuses a request (`stop_reason: "refusal"`), the suite is logged as `refused` and counted as failed, like `truncated`. That way every test comes from the same model.
- `generate.py` records the model ID, batch ID, request date, token counts and stop reason in every `generation.json`.

## 2. Generation settings
### Status: Final

| Setting | What it controls | Options | Trade-off |
|---|---|---|---|
| **Repeats** | How many tests we generate per function per condition | 1 · 3 · 5 | 3 is what's in the proposal. 5 is more reliable but costs ~1.7× |
| **Max tokens** | The longest response the model can give | A fixed number (e.g. 4,000) | Has to be big enough that tests don't get cut off |

**Why there's no randomness (temperature) setting:** we use Claude (claude-sonnet-5-5, #1), which doesn't let you set temperature

| Name | Preference | Why |
|---|---|---|
| Colin | 3 repeats, fixed token limit, same for every condition | The proposal is realistic and is a solid enough consistent benchmark to get what we want |
| Tasha | 3 repeats, fixed token limit, same for every condition | Allows for us to see any outliers and rerun as needed with three tests |
| Gurleen | | |

**Agreed choice:** 3 repeats per function per condition, the same settings for every condition, model default sampling (no temperature).

**Max tokens:** 16,000 for every request (raised from 8,000 on Nov 25, before any generation). 
Thinking can't be turned off on `claude-sonnet-5-5` and its tokens count toward the limit, so 8,000 risked 
cutting off many responses. Any response that hits the limit is logged as `truncated` (`generate.py` writes `"truncated": true` in `generation.json`) 
and counted as a failed suite (not re-run), so every condition is treated the same.

**Other failed responses:** a response with no code block is logged as `no_code`, and a refusal as `refused` (#1). 
Both count as failed suites, like `truncated`. Requests the API itself fails (`errored`, `expired`, `canceled`) aren't the model's answer, 
so nothing is saved and they're sent again in the next batch. How many is reported.

## 3. What code does the LLM see?
### Status: Tentative

| Option | Pros | Cons |
|---|---|---|
| **A. Just the function** | Short and cheap; the same for every function | No imports or helpers, so more tests will fail to run |
| **B. The whole file** | Includes imports and nearby helpers | Long files get expensive; the amount of context varies a lot |
| **C. The function + the file's imports/exports + the entry point** | Enough to write a runnable test; consistent | We need a small script to pull this out |

| Name | Preference | Why |
|---|---|---|
| Colin | Whatever is necessary for the context to be processable/compilable | While this may introduce bias, many instances of code assistance does NOT require full repository access, and this is especially an issue for models that cost and scale for code viewing such as Claude. Tradeoff is of course that this introduces bias. But we also have to take into account that if we are to use commercial models, that this is an inherent limitation |
| Tasha | C, with a per-repo setup line from the pilot (module system, test framework, how-to import | Identical for all three conditions and doesn't bias anything |
| Gurleen | | |

**Agreed choice:** C. Colin's "whatever is needed to compile" fits C.

Every prompt (all three conditions) contains, in this order:
1. A per-repo setup block: test runner, `import` vs `require`, where the test file is saved, which mocking library to use
2. The file's top-level imports and exports (exported functions and classes show only their signature)
3. The function's source, with its file path and line range
4. How to reach it (from `data/entry_points.csv`, #4), plus the entry point's code when it's defined at the top level of its file (up to 80 lines; longer ones show only the first line)

Built by `pipeline/build_prompts.py`. The prompts are saved in `prompts/<id>/<condition>.txt`, with a SHA-256 hash of each in `prompts/manifest.csv` so `generate.py` can record which frozen prompt it sent.

**Known limitation:** helpers in the same file that aren't exported (e.g. `printChild` for `printChildren`) aren't shown. This is the same in every condition, but it may lower execution success overall.

Built by `pipeline/build_prompts.py`.

## 4. Private functions: how does the LLM reach them?
### Status: Final

Some sampled functions aren't exported (e.g. `pauseStream` is only reachable through `pause()`).

| Option | Pros | Cons |
|---|---|---|
| **A. Name the entry point in the prompt** | Realistic and fair; the same in all conditions | We need to find the entry point for each private function |
| **B. Let the LLM figure it out** | No extra work for us | Lots of failures, so we'd mostly be measuring how good it is at guessing |
| **C. Drop private functions** | Simplest | Changes the sample and loses a lot of low-CTS functions |

| Name | Preference | Why |
|---|---|---|
| Colin | A (default), B (fallback) | When possible, this should be assumed by default. The developer has a responsibility to provide some level of context to the LLM, and this encompasses the earlier question of viewability of the LLM |
| Tasha | A. Shared context and not a hint.| Prevent bias or favouring for the guided condition. |
| Gurleen | | |

**Agreed choice:** A: Name the entry point in the prompt.

- The entry point is shared context, not part of the hint, so it appears in **all three** conditions (plain, generic, guided).
- Entry points were looked up by hand and saved in `data/entry_points.csv` (columns: `id`, `function`, `exported`, `entry_point`, `entry_file`, `notes`). It lists **38 functions**: 35 not exported from their file, and 3 exported under another name (`print` → `printEstree`, `registerUnhandledError` → `register`, `await_block` → `await`).
- **Fallback (no public entry point exists):** the prompt says the function isn't exported, and the LLM decides how to reach it. **One function uses it:** `parcel-L2` (`hmrApply`), a browser runtime script with no exports that's only reached from the HMR WebSocket handler. It's reported in the paper.
- **The 7 webpack chunk-graph functions** (`webpack-L1`, `L3`–`L6`, `L8`, `H6`) are nested inside `buildChunkGraph`, which needs a real `Compilation` object. Their entry point is `webpack()`, which is how the pilot tested webpack.
- **Entry-point code:** the prompt also shows the entry point's code (#3). It can't be found for 2 functions, which only name the entry point: `node-restify-H1` (`createResponse` isn't defined at the top level) and `preact-L6` (`render` is re-exported from `src/index.js`). For `webpack-H8`, it shows the local `var group = console.group || dummy;`. The exported `group` is built from that variable and appears in the imports-and-exports block.

## 5. Which CTS dimensions go into the hint?
### Status: Final

| Option | Pros | Cons |
|---|---|---|
| **A. The two weakest, ties broken alphabetically** (what the script does now) | Already implemented | Pretty arbitrary: it dropped Observability for `pauseStream` |
| **B. Every dimension below a threshold** (e.g. < 0.5), max 3 | More principled; doesn't drop anything important | Hints vary in length, so matching the generic prompt's length is harder |
| **C. The two weakest, ties broken by a fixed priority order** | Hints are always the same length | We'd have to justify the priority order |

| Name | Preference | Why |
|---|---|---|
| Colin | B | We want predictability. The purpose of the hint is to identify meaningful areas of improvement, so we want to keep dimensions which are important |
| Tasha | B, threshold < 0.5, max 3 dimensions | Doesn't arbitrarily drop important dimensions (like Observability for `pauseStream`). We can match the generic prompt to the average hint length |
| Gurleen | | |

**Agreed choice:** B, with a floor.

**Rule:**

1. Take every CTS dimension scoring **below 0.5**.
2. Keep **at most 3**, lowest scores first. Ties are broken **alphabetically** by dimension name (the order `sample_functions.py` already uses).
3. If none are below 0.5, use the **single weakest** dimension (at least 1).
4. If every dimension is 1.0 (2 high-CTS functions), the hint is a fixed line: "No major testing barriers were found."

**Why the floor:** all 48 high-CTS functions have no dimension below 0.5. Without it, their guided prompt would be the same as the plain one.

**Effect on the sample:** low-CTS hints have 1–3 dimensions; the tie-break only matters for `updateReject` (four dimensions at 0).

## 6. Generic-advice condition: all functions or just some?
### Status: Final

| Option | Pros | Cons |
|---|---|---|
| **A. All 96 functions** | Clean three-way comparison | +288 extra generations and Stryker runs |
| **B. Only the 48 low-CTS functions** | Half the cost, and that's where the effect matters most | Can't separate "longer prompt" from "CTS info" for high-CTS functions |

| Name | Preference | Why |
|---|---|---|
| Colin | A | If we can do this, probably should for the sake of the project's scope |
| Tasha | A, all 96 functions | Gives a clean three-way comparison, and Stryker time (~2 h) makes the extra runs manageable |
| Gurleen | | |

**Agreed choice:** A

## 7. One shot, or let the LLM fix its own errors?
### Status: Final

| Option | Pros | Cons |
|---|---|---|
| **A. One shot** | Simple; measures the prompt on its own | More tests will fail to run |
| **B. One repair round** (send the error back once, like TestPilot) | More runnable tests; closer to how people actually use LLMs | More complex, and RQ2 would then measure "after repair" |

| Name | Preference | Why |
|---|---|---|
| Colin | A | It's simpler to implement and also assumes less for RQ2 because each experiment only gets one attempt. Less variables to consider for bias, and prompts are often most important first time |
| Tasha | A, one shot | Keeps RQ2 clean, since execution success reflects the prompt alone and not a repair step |
| Gurleen | | |

**Agreed choice:** A

## 8. How do we combine the 3 repeats?
### Status: Final

| Option | Pros | Cons |
|---|---|---|
| **A. Average over the passing runs** (per function, per condition) | Uses all the data; matches the proposal | A function counts even if only 1 of its 3 runs passes |
| **B. Take the best run** | Shows what the model *can* do | Too optimistic and noisier |
| **C. Treat every run separately** | The most data points | The runs aren't independent, which messes up the stats |

| Name | Preference | Why |
|---|---|---|
| Colin | A | Most realistic estimate here that assumes the least bias and also is still easy to implement. B is cherry-picking, and C can end up being potentially misleading |
| Tasha | A, average over passing runs, and report how many of the 3 passed | Uses all the data and matches the proposal, without the stats problems of treating runs separately |
| Gurleen | | |

**Agreed choice:** A: mean mutation score over the passing runs, plus how many of the 3 runs passed.

- If 0 of 3 runs pass, the function is left out of the primary comparison and counts as 0 in the secondary.
- A run "passes" only if every test passed (`all_pass`) **and** Stryker scored it inside the function's lines.

## 9. Node version
### Status: Final

| Option | Pros | Cons |
|---|---|---|
| **A. Stay on Node 26** (what was used for the pilot) | All 6 pilots already pass on it | Newer than every repo's CI, so some errors might come from the environment, not the test |
| **B. Switch to Node 22 or 20** (via nvm) | Closer to what the repos actually test on | We'd have to re-check every pilot |

| Name | Preference | Why |
|---|---|---|
| Colin | A | We don't have the luxury to switch to a more universal version especially if it adds extra time for something that already passes on every pilot |
| Tasha | A, stay on Node 26 | All 6 pilots already pass on it. We'll record the version and tag environment-caused errors |
| Gurleen | | |

**Agreed choice:** A: stay on Node 26.

**Node version:** v26.8.2 (the version every pilot passed on; check with `node --version` before each run).

**Known Node 26 workarounds** (see `pilot/README.md`): no `corepack` (use the repo's bundled yarn), Mocha 8's CLI fails (use Mocha's API, as Stryker does), and preact's install hangs (use `npm ci --ignore-scripts`). Errors caused by the environment are tagged separately from test failures.

## 10. Is TypeScript in scope?
### Status: Final

| Option | Pros | Cons |
|---|---|---|
| **A. JavaScript only** (what we have now) | Already sampled and verified | Only 6 repos |
| **B. Add TypeScript repos** | More repos | Re-sampling and new pilots, with the deadline coming up fast |


| Name | Preference | Why |
|---|---|---|
| Colin | A | Typescript applications compile to JS code regardless. Still, this may be worth considering later down in the line, but we are strapped for time |
| Tasha | A, JavaScript only | Already sampled and verified, and adding TypeScript repos this close to the deadline is too risky. We can mention it as future work |
| Gurleen | | |

**Agreed choice:** A, JavaScript only. Decided by the team without the instructor's input, given the deadline. TypeScript repos are mentioned as future work.

## 11. Which suites get mutation-tested?
### Status: Tentative

Stryker only runs if every test passes on the original code first, so a suite with a failing test can't get a mutation score as it is. Every suite still counts for RQ2, whatever happens here.

| Option | Pros | Cons |
|---|---|---|
| **A. Only `all_pass` suites** | Simple; matches "passing suite" in the comparison rule; already how `run_stryker.py --all` works | A suite with 9 good tests and 1 bad one gets no score |
| **B. Remove the failing tests and score the rest** | More suites get a score | Needs code that skips individual tests for each of the 3 runners; harder to explain |

A suite that passed stage 4 but fails Stryker's first run (`dry_run_failed`, usually a flaky test) counts as failed.

| Name | Preference | Why |
|---|---|---|
| Colin | | |
| Tasha | A | Already how `run_stryker.py --all` works and matches "passing suite" in the comparison rule. B is future work |
| Gurleen | | |

**Agreed choice:** A: only `all_pass` suites are mutation-tested.

## 12. Prompt and analysis details
### Status: Tentative

| Question | Options | Suggested |
|---|---|---|
| **Generic prompt length** | One generic prompt (~44 words, the average hint) · one per CTS group | One per group, since each group is analyzed on its own (high hints average ~25–30 words, low ~50–80) |
| **Also compare guided vs. generic?** | Only guided − plain · also guided − generic | Also guided − generic; that's what the generic condition is for (RQ1 follow-up 2) |
| **Correct for multiple tests?** | None · Holm | Holm within each RQ (RQ1 runs 8 Wilcoxon tests) |

**Why the correction matters:** in `analyze.py --demo`, the fake data gives low and high exactly the same guided boost, yet one low-vs-high test comes out at p = 0.027. With 12 tests in RQ1 (8 Wilcoxon, 4 Mann–Whitney), one or two chance "significant" results are expected without a correction.

| Name | Preference | Why |
|---|---|---|
| Colin | | |
| Tasha | One generic prompt per group, also guided − generic, Holm | Matches each group's hint length; guided − generic is the whole point of the generic condition; Holm keeps chance results out |
| Gurleen | | |

**Agreed choice:**
- **Generic prompt length:** one generic text per CTS group, within 15% of that group's mean hint length (checked by `build_prompts.py --dry-run`).
- **Comparisons:** guided − plain (primary) and guided − generic.
- **Correction:** Holm within each RQ. For RQ1 that's the 12 main tests (8 Wilcoxon, 4 Mann–Whitney). Per-repo, leave-one-repo-out and weighted checks are robustness checks and aren't corrected.

---

## Change log

| Date          | Decision            | Change            | Who          |
|---------------|---------------------|-------------------|--------------|
| November 20th | 2, 4, 5, 6, 7, 8, 9, 10 | Finalized answers | Colin, Tasha |
| November 20th | 2, 4, 5, 9, 10 | Added the details: max tokens, entry-point fallback, the full hint rule, exact Node version, TypeScript decided by the team | Tasha        |
| November 20th | 8, 11, 12 | Clarified #8; proposed #11 (which suites get mutation-tested) and #12 (prompt and analysis details); earlier decisions marked Final | Tasha        |
| November 20th | 2, 4, 12 | Recorded the entry-point lookup (38 functions, 1 fallback) and the truncation file; added the demo example to #12 | Tasha |
| November 25th | 1, 3, 11, 12 | Set as Tentative: `claude-opus-5-5` (effort medium); option C context; `all_pass` only; per-group generic text, guided − generic, Holm. Open to objections until Nov 26 | Tasha |
| November 25th | 2 | Max tokens 8,000 → 16,000, before any generation (thinking tokens count toward the limit) | Tasha |
| November 25th | 3, 4 | Prompts also show the entry point's code (≤ 80 lines); 2 functions only name it; webpack-H8 note; same-file helpers listed as a limitation | Tasha |
| November 25th | 1, 2 | Model changed to `claude-sonnet-5-5` via the Batch API (cost); effort `high`; refusals counted as failed with no model fallback | Tasha |
| November 25th | 2 | Added `no_code`; API-side failures are re-sent, not counted | Tasha |
