# Decisions

This file tracks the methodology decisions for TGTG. The goal is to lock everything in **before** we generate any tests, so the results can't influence our choices (and so we can point to this file if anyone asks).

Decisions were frozen on **November 26th**, when `prompts/` was committed and before any tests were generated.
All decisions are now **Final** or **Archived**. Any later change needs a change-log entry with a reason, and can't be based on results.

> **Scope change (Nov 25):** after discussing with Dr. Alimadadi, the study now looks only at **controllability (C) and observability (O)**: hints about C, about O, and about both. The sample, conditions and analysis changed; see **#0**. Sections the redesign replaced are marked **Archived** and kept for the record.

**Status key:**

| Status              | Meaning                                                                          |
| ------------------- | -------------------------------------------------------------------------------- |
| **Tentative** | We've agreed for now, but it can still change before the freeze                  |
| **Proposed**  | A suggestion that hasn't been agreed yet                                         |
| **Waiting**   | Depends on someone outside the team (e.g. the instructor)                        |
| **Final**     | Frozen. Changes need a change-log entry and can't happen after generation starts |
| **Archived**  | No longer applies after a later decision; kept so the history stays visible      |

## 0. Scope change: controllability and observability only

### Status: Final

**Why:** Dr. Alimadadi recommended narrowing the 7 CTS dimensions to 2–3 hint types (controllability, observability, and both together) and grounding the method in similar studies.

| Area                  | Before                                    | Now                                                                          | See      |
| --------------------- | ----------------------------------------- | ---------------------------------------------------------------------------- | -------- |
| Hint content          | The 1–3 weakest of 7 dimensions          | Fixed per condition: C, O, or C+O                                            | #13      |
| Conditions            | plain, generic, guided                    | plain, C hint, O hint, C+O hint                                              | #13      |
| Generic-advice prompt | Separated "longer prompt" from "CTS info" | Dropped; matched vs. mismatched hints do that job                            | #13, #14 |
| Sample                | 96 functions, low vs. high CTS            | 72 functions in 4 C × O cells, 3 per repo per cell                          | #15      |
| Analysis              | guided − plain per CTS group             | Each hint vs. plain on the functions it targets, plus matched vs. mismatched | #14      |
| Requests              | 96 × 3 conditions × 3 repeats = 864     | 72 × 4 × 3 = 864 (unchanged)                                               | #2       |

**Unchanged:** repositories, model and settings (#1, #2), context shown (#3), entry-point approach (#4), one shot (#7), combining repeats (#8), Node (#9), JavaScript only (#10), `all_pass` only (#11), mutation scope and the comparison rule.

## Earlier decisions (from the proposal and pilot)

These came out of the proposal and the pilot. Nobody objected, so they're considered Final.

| Decision             | Current choice                                                                             | Status   | Date            |
| -------------------- | ------------------------------------------------------------------------------------------ | -------- | --------------- |
| Repositories         | 6 (prettier, parcel, svelte, webpack, node-restify, preact)                                | Final    | Nov 6           |
| Sample               | ~~96 functions, 8 low + 8 high per repo, seed 479~~ → 72 functions in C × O cells (#15) | Archived | Nov 6 → Nov 25 |
| Few-mutant functions | Keep them in the sample; report mutant counts; weighted robustness check                   | Final    | Nov 6           |
| Stryker configs      | One per repo, based on the pilot configs                                                   | Final    | Nov 8           |
| Mutation scope       | Only the target function's line range, only the generated test file                        | Final    | Proposal        |
| Comparison rule      | Primary: functions where both the hint condition and plain pass. Secondary: failed = 0     | Final    | Proposal        |

## 1. Which LLM(s)?

### Status: Final

| Option                                              | Pros                                                             | Cons                                            |
| --------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------- |
| **A. One commercial model**                   | Simple and strong; reflects what people actually use             | Results are tied to one model; costs money      |
| **B. One commercial + one open-weight model** | Stronger findings if both agree; anyone can rerun the open model | Double the runs and more setup                  |
| **C. Open-weight only**                       | Free and fully reproducible                                      | Probably weaker tests; less like real-world use |

| Name    | Preference            | Why                                                                                                                                                                |
| ------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Colin   | A                     | Within the timeframe given, commercial models are not only easier to test, but significantly more accessible and relatable for the audience of the paper           |
| Tasha   | A with B as a stretch | Two models would be better for comparisons but it's also a lot more work with such a tight timeline                                                                |
| Gurleen | A                     | I think one model keeps the comparison between conditions clean. A second model would double the runs, and with our timeline that's a lot. It could be future work |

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

| Setting              | What it controls                                      | Options                     | Trade-off                                                        |
| -------------------- | ----------------------------------------------------- | --------------------------- | ---------------------------------------------------------------- |
| **Repeats**    | How many tests we generate per function per condition | 1 · 3 · 5                 | 3 is what's in the proposal. 5 is more reliable but costs ~1.7× |
| **Max tokens** | The longest response the model can give               | A fixed number (e.g. 4,000) | Has to be big enough that tests don't get cut off                |

**Why there's no randomness (temperature) setting:** we use Claude (claude-sonnet-5-5, #1), which doesn't let you set temperature

| Name    | Preference                                             | Why                                                                                                                                                             |
| ------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | 3 repeats, fixed token limit, same for every condition | The proposal is realistic and is a solid enough consistent benchmark to get what we want                                                                        |
| Tasha   | 3 repeats, fixed token limit, same for every condition | Allows for us to see any outliers and rerun as needed with three tests                                                                                          |
| Gurleen | 3 repeats, fixed token limit, same for every condition | Three repeats match the proposal and let us spot outliers without the extra cost of five. Using the same settings for every condition keeps the comparison fair |

**Agreed choice:** 3 repeats per function per condition, the same settings for every condition, model default sampling (no temperature).

**Max tokens:** 16,000 for every request (raised from 8,000 on Nov 25, before any generation).
Thinking can't be turned off on `claude-sonnet-5-5` and its tokens count toward the limit, so 8,000 risked
cutting off many responses. Any response that hits the limit is logged as `truncated` (`generate.py` writes `"truncated": true` in `generation.json`)
and counted as a failed suite (not re-run), so every condition is treated the same.

**Other failed responses:** a response with no code block is logged as `no_code`, and a refusal as `refused` (#1).
Both count as failed suites, like `truncated`. Requests the API itself fails (`errored`, `expired`, `canceled`) aren't the model's answer,
so nothing is saved and they're sent again in the next batch. How many is reported.

**Request count (redesign):** 72 functions × 4 conditions × 3 repeats = 864 requests, the same as the original design (96 × 3 × 3).

## 3. What code does the LLM see?

### Status: Final

| Option                                                                   | Pros                                         | Cons                                                         |
| ------------------------------------------------------------------------ | -------------------------------------------- | ------------------------------------------------------------ |
| **A. Just the function**                                           | Short and cheap; the same for every function | No imports or helpers, so more tests will fail to run        |
| **B. The whole file**                                              | Includes imports and nearby helpers          | Long files get expensive; the amount of context varies a lot |
| **C. The function + the file's imports/exports + the entry point** | Enough to write a runnable test; consistent  | We need a small script to pull this out                      |

| Name    | Preference                                                                                 | Why                                                                                                                                                                                                                                                                                                                                                                           |
| ------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | Whatever is necessary for the context to be processable/compilable                         | While this may introduce bias, many instances of code assistance does NOT require full repository access, and this is especially an issue for models that cost and scale for code viewing such as Claude. Tradeoff is of course that this introduces bias. But we also have to take into account that if we are to use commercial models, that this is an inherent limitation |
| Tasha   | C, with a per-repo setup line from the pilot (module system, test framework, how-to import | Identical for all three conditions and doesn't bias anything                                                                                                                                                                                                                                                                                                                  |
| Gurleen | C                                                                                          | I think C gives the model enough to write a test that can run, and it's the same in every condition, so it doesn't favour the hints. Unexported helpers may lower execution success, but that's a known limitation                                                                                                                                                            |

**Agreed choice:** C. Colin's "whatever is needed to compile" fits C.

Every prompt (all four conditions) contains, in this order:

1. A per-repo setup block: test runner, `import` vs `require`, where the test file is saved, which mocking library to use
2. The file's top-level imports and exports (exported functions and classes show only their signature)
3. The function's source, with its file path and line range
4. How to reach it (from `data/entry_points_co.csv`, #4), plus the entry point's code when it's defined at the top level of its file (up to 80 lines; longer ones show only the first line)

Built by `pipeline/build_prompts.py`. The prompts are saved in `prompts/<id>/<condition>.txt`, with a SHA-256 hash of each in `prompts/manifest.csv` so `generate.py` can record which frozen prompt it sent.

**Known limitation:** helpers in the same file that aren't exported (e.g. `printChild` for `printChildren`) aren't shown. This is the same in every condition, but it may lower execution success overall.

## 4. Private functions: how does the LLM reach them?

### Status: Final

Some sampled functions aren't exported (e.g. `pauseStream` is only reachable through `pause()`).

| Option                                          | Pros                                           | Cons                                                                     |
| ----------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------ |
| **A. Name the entry point in the prompt** | Realistic and fair; the same in all conditions | We need to find the entry point for each private function                |
| **B. Let the LLM figure it out**          | No extra work for us                           | Lots of failures, so we'd mostly be measuring how good it is at guessing |
| **C. Drop private functions**             | Simplest                                       | Changes the sample and loses a lot of low-CTS functions                  |

| Name    | Preference                        | Why                                                                                                                                                                                                   |
| ------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | A (default), B (fallback)         | When possible, this should be assumed by default. The developer has a responsibility to provide some level of context to the LLM, and this encompasses the earlier question of viewability of the LLM |
| Tasha   | A. Shared context and not a hint. | Prevent bias or favouring for the guided condition.                                                                                                                                                   |
| Gurleen |                                   |                                                                                                                                                                                                       |

**Agreed choice:** A: Name the entry point in the prompt.

- The entry point is shared context, not part of the hint, so it appears in **all four** conditions (plain, C hint, O hint, C+O hint).
- **C × O sample (current):** entry points are in `data/entry_points_co.csv` (columns: `id`, `function`, `exported`, `entry_point`, `entry_file`, `notes`; keyed by the new IDs, e.g. `prettier-LL1`). It lists **27 functions**: 26 not exported from their file and 1 reached on require. The other 45 are exported from their own file. 4 rows carried over from the original sample (`webpack-LL1`, `node-restify-LL1`, `node-restify-HH3`, `preact-HH2`). Every chain was traced by hand (entry point → … → function) and recorded in `notes`. `scripts/check_entry_points.py` checks the IDs, that each entry point is exported, and that every function without a row is exported.
- **Require-time function (`exported = on require`):** `node-restify-LL2` (`exportStaticProvider`) is a module-level IIFE in `lib/dtrace.js`. It runs when the file is first required, and the module exports its return value. The prompt says to test it by requiring the module. It deliberately doesn't mention clearing the require cache: that's a controllability tip, and it would leak the C hint into every condition.
- **No fallback functions:** bundle-runtime code like `hmrApply` is now excluded by the sampler (#15), so no function uses the "choose how to reach it" fallback.
- **Nested chunk-graph functions:** `webpack-LL1` and `webpack-LL2` are nested inside `buildChunkGraph`; their entry point is `webpack()`, as in the pilot.
- **Stats-grouping functions:** `webpack-HL2` (`groupByFlag`) and `webpack-HH2` (`moduleGroup`) only run when stats are generated with module grouping; their entry point is `webpack → stats.toJson()`. The same file has a second `groupByFlag` (for assets); the prompt's file and line range point to the right one.
- **Entry-point code** gets re-checked when the prompts are rebuilt. Any function where it can't be found will be listed here.
- **Notes column stays internal (Nov 25):** the `notes` column holds the hand-traced call chain for each row (with line numbers). It's for the team to check and audit reachability, and is **not** sent to the LLM. Only `exported`, `entry_point` and `entry_file` shape the prompt's reach sentence. Several notes describe how to trigger a function (e.g. "runs at import", "re-queued with process.nextTick"), which overlaps with the controllability hint. Putting them in every condition would leak part of the C hint into the plain prompt. If a built prompt turns out not to say how to trigger its function, we add a short factual trigger to `entry_point` (like `webpack → stats.toJson()`) and log it here as an amendment.
- **Original CTS sample (archived, kept for the record):** the bullets below describe `data/entry_points.csv` for the original 96 functions.
  - Entry points were looked up by hand and saved in `data/entry_points.csv`. It lists **38 functions**: 35 not exported from their file, and 3 exported under another name (`print` → `printEstree`, `registerUnhandledError` → `register`, `await_block` → `await`).
  - **Fallback (no public entry point exists):** the prompt says the function isn't exported, and the LLM decides how to reach it. **One function uses it:** `parcel-L2` (`hmrApply`), a browser runtime script with no exports that's only reached from the HMR WebSocket handler.
  - **The 7 webpack chunk-graph functions** (`webpack-L1`, `L3`–`L6`, `L8`, `H6`) are nested inside `buildChunkGraph`, which needs a real `Compilation` object. Their entry point is `webpack()`, which is how the pilot tested webpack.
  - **Entry-point code:** the prompt also shows the entry point's code (#3). It can't be found for 2 functions, which only name the entry point: `node-restify-H1` (`createResponse` isn't defined at the top level) and `preact-L6` (`render` is re-exported from `src/index.js`). For `webpack-H8`, it shows the local `var group = console.group || dummy;`. The exported `group` is built from that variable and appears in the imports-and-exports block.
- **Amendment (Nov 26, before generation):** after reading the built prompts, 4 rows didn't say how to trigger their function, so a short factual trigger was added to `entry_point` (the #4 rule above): `preact-LH1` (a dispatched DOM event via an event prop), `webpack-HL2` and `webpack-HH2` (`stats.toJson({ groupModulesByAttributes: true })`), and `node-restify-LH1` (`server.get()` and the other route methods).

## 5. Which CTS dimensions go into the hint?

### Status: Archived (Nov 25), replaced by #13

> The hint no longer depends on which dimensions are weakest. Each condition gives a fixed type of hint (C, O, or C+O). The rule below applied to the original 96-function sample.

| Option                                                                              | Pros                                             | Cons                                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------- |
| **A. The two weakest, ties broken alphabetically** (what the script does now) | Already implemented                              | Pretty arbitrary: it dropped Observability for `pauseStream`          |
| **B. Every dimension below a threshold** (e.g. < 0.5), max 3                  | More principled; doesn't drop anything important | Hints vary in length, so matching the generic prompt's length is harder |
| **C. The two weakest, ties broken by a fixed priority order**                 | Hints are always the same length                 | We'd have to justify the priority order                                 |

| Name    | Preference                           | Why                                                                                                                                                |
| ------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | B                                    | We want predictability. The purpose of the hint is to identify meaningful areas of improvement, so we want to keep dimensions which are important  |
| Tasha   | B, threshold < 0.5, max 3 dimensions | Doesn't arbitrarily drop important dimensions (like Observability for `pauseStream`). We can match the generic prompt to the average hint length |
| Gurleen | B, threshold < 0.5, max 3            | It's an automatic rule that's easy to explain, so nobody has to hand-pick hints per function                                                       |

**Agreed choice:** B, with a floor.

**Rule:**

1. Take every CTS dimension scoring **below 0.5**.
2. Keep **at most 3**, lowest scores first. Ties are broken **alphabetically** by dimension name (the order `sample_functions.py` already uses).
3. If none are below 0.5, use the **single weakest** dimension (at least 1).
4. If every dimension is 1.0 (2 high-CTS functions), the hint is a fixed line: "No major testing barriers were found."

**Why the floor:** all 48 high-CTS functions have no dimension below 0.5. Without it, their guided prompt would be the same as the plain one.

**Effect on the sample:** low-CTS hints have 1–3 dimensions; the tie-break only matters for `updateReject` (four dimensions at 0).

## 6. Generic-advice condition: all functions or just some?

### Status: Archived (Nov 25), replaced by #13

> The generic-advice condition is dropped. Its job (separating "a longer, testing-focused prompt" from "the testability information") is now done by comparing matched and mismatched hints (#14).

| Option                                     | Pros                                                    | Cons                                                                  |
| ------------------------------------------ | ------------------------------------------------------- | --------------------------------------------------------------------- |
| **A. All 96 functions**              | Clean three-way comparison                              | +288 extra generations and Stryker runs                               |
| **B. Only the 48 low-CTS functions** | Half the cost, and that's where the effect matters most | Can't separate "longer prompt" from "CTS info" for high-CTS functions |

| Name    | Preference          | Why                                                                                         |
| ------- | ------------------- | ------------------------------------------------------------------------------------------- |
| Colin   | A                   | If we can do this, probably should for the sake of the project's scope                      |
| Tasha   | A, all 96 functions | Gives a clean three-way comparison, and Stryker time (~2 h) makes the extra runs manageable |
| Gurleen | A                   | Every function gets the same setup, which is simpler than splitting it by group             |

**Agreed choice:** A

## 7. One shot, or let the LLM fix its own errors?

### Status: Final

| Option                                                                   | Pros                                                        | Cons                                                    |
| ------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------- |
| **A. One shot**                                                    | Simple; measures the prompt on its own                      | More tests will fail to run                             |
| **B. One repair round** (send the error back once, like TestPilot) | More runnable tests; closer to how people actually use LLMs | More complex, and RQ2 would then measure "after repair" |

| Name    | Preference  | Why                                                                                                                                                                                         |
| ------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | A           | It's simpler to implement and also assumes less for RQ2 because each experiment only gets one attempt. Less variables to consider for bias, and prompts are often most important first time |
| Tasha   | A, one shot | Keeps RQ2 clean, since execution success reflects the prompt alone and not a repair step                                                                                                    |
| Gurleen | A           | One call per test is simpler and faster to run, and there's no repair loop to build                                                                                                         |

**Agreed choice:** A

## 8. How do we combine the 3 repeats?

### Status: Final

| Option                                                                   | Pros                                    | Cons                                                   |
| ------------------------------------------------------------------------ | --------------------------------------- | ------------------------------------------------------ |
| **A. Average over the passing runs** (per function, per condition) | Uses all the data; matches the proposal | A function counts even if only 1 of its 3 runs passes  |
| **B. Take the best run**                                           | Shows what the model *can* do         | Too optimistic and noisier                             |
| **C. Treat every run separately**                                  | The most data points                    | The runs aren't independent, which messes up the stats |

| Name    | Preference                                                        | Why                                                                                                                                                              |
| ------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | A                                                                 | Most realistic estimate here that assumes the least bias and also is still easy to implement. B is cherry-picking, and C can end up being potentially misleading |
| Tasha   | A, average over passing runs, and report how many of the 3 passed | Uses all the data and matches the proposal, without the stats problems of treating runs separately                                                               |
| Gurleen | A                                                                 | Averaging is the simplest way to combine 3 runs and it's easy to explain                                                                                         |

**Agreed choice:** A: mean mutation score over the passing runs, plus how many of the 3 runs passed.

- If 0 of 3 runs pass, the function is left out of the primary comparison and counts as 0 in the secondary.
- A run "passes" only if every test passed (`all_pass`) **and** Stryker scored it inside the function's lines.

## 9. Node version

### Status: Final

| Option                                                     | Pros                                      | Cons                                                                                     |
| ---------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| **A. Stay on Node 26** (what was used for the pilot) | All 6 pilots already pass on it           | Newer than every repo's CI, so some errors might come from the environment, not the test |
| **B. Switch to Node 22 or 20** (via nvm)             | Closer to what the repos actually test on | We'd have to re-check every pilot                                                        |

| Name    | Preference         | Why                                                                                                                                              |
| ------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Colin   | A                  | We don't have the luxury to switch to a more universal version especially if it adds extra time for something that already passes on every pilot |
| Tasha   | A, stay on Node 26 | All 6 pilots already pass on it. We'll record the version and tag environment-caused errors                                                      |
| Gurleen | A                  | The pilots already pass on Node 26, so switching would just cost time                                                                            |

**Agreed choice:** A: stay on Node 26.

**Node version:** v26.8.2 (the version every pilot passed on; check with `node --version` before each run).

**Known Node 26 workarounds** (see `pilot/README.md`): no `corepack` (use the repo's bundled yarn), Mocha 8's CLI fails (use Mocha's API, as Stryker does), and preact's install hangs (use `npm ci --ignore-scripts`). Errors caused by the environment are tagged separately from test failures.

## 10. Is TypeScript in scope?

### Status: Final

| Option                                          | Pros                         | Cons                                                         |
| ----------------------------------------------- | ---------------------------- | ------------------------------------------------------------ |
| **A. JavaScript only** (what we have now) | Already sampled and verified | Only 6 repos                                                 |
| **B. Add TypeScript repos**               | More repos                   | Re-sampling and new pilots, with the deadline coming up fast |

| Name    | Preference         | Why                                                                                                                                              |
| ------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Colin   | A                  | Typescript applications compile to JS code regardless. Still, this may be worth considering later down in the line, but we are strapped for time |
| Tasha   | A, JavaScript only | Already sampled and verified, and adding TypeScript repos this close to the deadline is too risky. We can mention it as future work              |
| Gurleen | A                  | Skipping TypeScript saves time, and it can be future work                                                                                        |

**Agreed choice:** A, JavaScript only. Decided by the team without the instructor's input, given the deadline. TypeScript repos are mentioned as future work.

## 11. Which suites get mutation-tested?

### Status: Final

Stryker only runs if every test passes on the original code first, so a suite with a failing test can't get a mutation score as it is. Every suite still counts for RQ2, whatever happens here.

| Option                                                   | Pros                                                                                               | Cons                                                                                |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **A. Only `all_pass` suites**                    | Simple; matches "passing suite" in the comparison rule; already how `run_stryker.py --all` works | A suite with 9 good tests and 1 bad one gets no score                               |
| **B. Remove the failing tests and score the rest** | More suites get a score                                                                            | Needs code that skips individual tests for each of the 3 runners; harder to explain |

A suite that passed stage 4 but fails Stryker's first run (`dry_run_failed`, usually a flaky test) counts as failed.

| Name    | Preference | Why                                                                                                             |
| ------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| Colin   |            |                                                                                                                 |
| Tasha   | A          | Already how `run_stryker.py --all` works and matches "passing suite" in the comparison rule. B is future work |
| Gurleen | A          | It's the simplest option, since only suites that pass get scored, and the script already does that              |

**Agreed choice:** A: only `all_pass` suites are mutation-tested.

## 12. Prompt and analysis details

### Status: Archived (Nov 25), replaced by #14

> The generic-prompt length rule and the guided − generic comparison no longer apply. **Holm within each RQ carries over** to #14.

| Question                                   | Options                                                               | Suggested                                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Generic prompt length**            | One generic prompt (~44 words, the average hint) · one per CTS group | One per group, since each group is analyzed on its own (high hints average ~25–30 words, low ~50–80) |
| **Also compare guided vs. generic?** | Only guided − plain · also guided − generic                        | Also guided − generic; that's what the generic condition is for (RQ1 follow-up 2)                     |
| **Correct for multiple tests?**      | None · Holm                                                          | Holm within each RQ (RQ1 runs 8 Wilcoxon tests)                                                        |

**Why the correction matters:** in `analyze.py --demo`, the fake data gives low and high exactly the same guided boost, yet one low-vs-high test comes out at p = 0.027. With 12 tests in RQ1 (8 Wilcoxon, 4 Mann–Whitney), one or two chance "significant" results are expected without a correction.

| Name    | Preference                                                 | Why                                                                                                                            |
| ------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Colin   |                                                            |                                                                                                                                |
| Tasha   | One generic prompt per group, also guided − generic, Holm | Matches each group's hint length; guided − generic is the whole point of the generic condition; Holm keeps chance results out |
| Gurleen | One generic prompt per group, also guided − generic, Holm | I think one generic text per group is simple to set up, and Holm is a standard fix that's easy to apply                        |

**Agreed choice:**

- **Generic prompt length:** one generic text per CTS group, within 15% of that group's mean hint length (checked by `build_prompts.py --dry-run`).
- **Comparisons:** guided − plain (primary) and guided − generic.
- **Correction:** Holm within each RQ. For RQ1 that's the 12 main tests (8 Wilcoxon, 4 Mann–Whitney). Per-repo, leave-one-repo-out and weighted checks are robustness checks and aren't corrected.

## 13. Prompt conditions and hint content

### Status: Final

| Condition   | "Testing notes" section |
| ----------- | ----------------------- |
| `plain`   | none                    |
| `c_hint`  | controllability only    |
| `o_hint`  | observability only      |
| `co_hint` | both                    |

**Fully crossed:** every function gets all four prompts, including hints about a barrier it doesn't have (e.g. an O hint on a function that's only low on C). That's what makes the matched vs. mismatched comparison in #14 possible.

**Carried over:** hints describe barriers, never expected behaviour; everything else in the prompt is identical across conditions (#3, #4).

**Open questions:**

| Question                                                                                                              | Options                                                                                                                                                                                                                  | Suggested                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Hint detail**                                                                                                 | A. General description of the dimension (same text for every function) · B. Function-specific facts from the analyzer's sub-measures (e.g. "reads module variable `cache`", "returns nothing; writes `this.state`") | B, as long as each fact names a barrier, not what the output should be                                                                                 |
| **What does a hint say when the function has no barrier on that dimension?** (e.g. C hint on a C-high function) | A. A fixed line: "No major controllability barriers were found." · B. Describe what the analyzer measured anyway (e.g. "All inputs come through parameters; it reads no globals or imports")                            | B: keeps hint lengths similar across cells, so matched vs. mismatched is a fair length control. With A, a mismatched hint is barely longer than plain. |
| **Length matching**                                                                                             | Match the average C and O hint lengths (±15%, checked by `build_prompts.py --dry-run`) · no matching                                                                                                                 | Match on average                                                                                                                                       |
| **Condition names** (code and `runs/` folders)                                                                | `plain`, `c_hint`, `o_hint`, `co_hint`                                                                                                                                                                           | As listed                                                                                                                                              |

| Name    | Preference | Why                                                                                           |
| ------- | ---------- | --------------------------------------------------------------------------------------------- |
| Colin   |            |                                                                                               |
| Tasha   |            |                                                                                               |
| Gurleen | A + ii     | The same sentence for every function is easy to build and check, with no writing per function |

**Agreed choice:** A + ii (Nov 25).

- **Hint text:** the same barrier sentence for every function that's low on that dimension (the original C and O sentences from `pipeline/hints.py`).
- **No barrier:** "No major controllability barriers were found." (and the same for observability).
- **C+O:** one intro line, a bullet per barrier the function has, then one "none found" line for the other dimension (e.g. "No major observability barriers were found.").
- **Length:** reported by `hints.py --dry-run`, not forced to match. With option ii, the "none found" lines are much shorter than barrier hints by design.
- **Names:** `plain`, `c_hint`, `o_hint`, `co_hint`.
- Written to `data/hints_co.csv` by `pipeline/hints.py`.

## 14. Analysis plan

### Status: Final

**Research questions:**

- **RQ1:** Does a C hint, an O hint, or both get a higher **mutation score** than plain, on functions that have that barrier?
- **RQ2:** Same question, but for **execution success**.
- **RQ3 (specificity):** Does a hint help more on functions that actually have its barrier than on ones that don't?

**What we expect (written before generation):** C hints mostly help tests run (setup and mocking), O hints mostly help tests catch bugs (what to assert on), and C+O does at least as well as either hint alone on functions that are low on both.

**Main comparisons** (paired Wilcoxon signed-rank, one value per function, see #8):

| Comparison                         | Functions       | n  |
| ---------------------------------- | --------------- | -- |
| C hint vs. plain                   | C-low (LL + LH) | 36 |
| O hint vs. plain                   | O-low (LL + HL) | 36 |
| C+O vs. plain                      | LL              | 18 |
| C+O vs. C hint, and C+O vs. O hint | LL              | 18 |

**Specificity (RQ3):** Mann–Whitney U comparing how much the C hint helps on C-low vs. C-high functions. Same for O.

**Other option we looked at:** one combined model of all the factors (e.g. an aligned rank transform ANOVA). It uses all the data at once, but it's harder to explain and doesn't fit how `analyze.py` already works.

| Name    | Preference                           | Why                                                                        |
| ------- | ------------------------------------ | -------------------------------------------------------------------------- |
| Colin   |                                      |                                                                            |
| Tasha   | Wilcoxon set, two-sided, Holm per RQ | Simple paired tests that match `analyze.py`; each test maps to one RQ    |
| Gurleen | Wilcoxon set, two-sided, Holm per RQ | Wilcoxon is a simple test, and one group of tests per RQ is easy to follow |

**Agreed choice:** the Wilcoxon set (Nov 26).

- **Two-sided tests, α = 0.05.** We expect hints to help, but they could also hurt, and we want to be able to catch that.
- **What we measure for each function and condition:**
  - *Mutation score (RQ1):* the average over the runs that passed (#8). The main test only uses functions with at least 1 passing run in both conditions, so n may be under 36 or 18; we'll always report it. As a backup check, functions with no passing runs count as 0.
  - *Execution success (RQ2):* how many of the 3 runs passed (0, ⅓, ⅔ or 1). Every function counts.
- **Holm correction, one group of tests per RQ:**
  - RQ1: the 3 "vs. plain" comparisons on mutation score
  - RQ2: the same 3 on execution success
  - RQ3: C and O specificity, on both measures (4 tests)
- **Extra checks (not corrected, and labelled as extra):** C+O vs. each single hint, per-repo results, leaving out one repo at a time, weighting by mutant count, HH as a no-barrier baseline, and the 7 dimension scores as covariates.
- **Ties:** functions with no difference between conditions are dropped from the test (SciPy's default). We report how many.
- **Effect sizes:** every test reports the median difference, rank-biserial r, and a Hodges–Lehmann estimate with a 95% CI, so we show how big the change is and not just whether it's significant.
- **Sample size:** with 36 functions we can reliably detect a medium effect; with 18, only a fairly large one. A non-significant result gets written up as "no detectable effect", not as "no effect".

## 15. Sampling for the C × O design

### Status: Final

**Rule** (`scripts/sample_functions.py --mode co`, seed 479; the original `--mode cts` still reproduces `tgtg_sample.csv` exactly):

- **C cut-offs** from the whole corpus: low ≤ 0.5556 (bottom 20%), high ≥ 0.8778 (top 20%)
- **O cut-offs:** low = exactly 0, high = exactly 1. O is nearly binary in the released data (~46% of all functions score 0, ~50% score 1), so a percentile cut-off doesn't work.
- **Cells:** `LL`, `LH`, `HL`, `HH` (first letter C, second letter O; L = hard to test)
- **Draw:** 3 per repo per cell, each (repo, cell) pool shuffled with its own seed. Short cells are topped up round-robin from prettier → parcel → svelte.
- **Extra filters (co mode only):** generated files (svelte error/warning messages, prettier builtin-plugin lists, parcel's napi loader): 272 · CLI and dev tooling (`cli/`, `packages/dev/`, `@parcel/create-react-app`): 56 · bundle-runtime code (`packages/runtimes/`, webpack `hot/`): 17 · functions that return a value without a `return` statement (concise arrows, generators): 18

**Result:** 72 functions, 18 per cell, 5 top-ups (prettier LL, parcel LH, svelte LH, prettier HL, parcel HL). 72/72 found at the verified commits.

| Repo         | LL pool / taken | LH      | HL      | HH      |
| ------------ | --------------- | ------- | ------- | ------- |
| prettier     | 12 / 4          | 265 / 3 | 10 / 4  | 150 / 3 |
| parcel       | 12 / 3          | 72 / 4  | 11 / 4  | 67 / 3  |
| svelte       | 82 / 3          | 107 / 4 | 127 / 3 | 327 / 3 |
| webpack      | 4 / 3           | 1 / 1   | 4 / 3   | 17 / 3  |
| node-restify | 2 / 2           | 5 / 3   | 1 / 1   | 4 / 3   |
| preact       | 5 / 3           | 6 / 3   | 11 / 3  | 21 / 3  |

**Known limitations:**

- **Analyzer quirk:** `Observability.ts` only counts `return` statements, so concise arrows and generators score O = 0 even though they return values. These were excluded. It also counts returns inside nested functions toward the outer function, which may raise O for some functions; those weren't filtered. Worth raising with Dr. Alimadadi.
- **"O-low" mostly means "returns nothing,"** given how O is scored.
- **The other five dimensions aren't controlled.** They're recorded in the sample and reported as covariates.
- **Small pools:** node-restify and webpack contribute their whole pool in short cells, so there's no random draw there.
- 2 of webpack's 3 LL functions are in `buildChunkGraph`. HL has several 3-line functions (few mutants). `prettier-LL3` (`assertRaw`) is a dev-only self-check.

## 16. Deep-repeat check (exploratory)

### Status: Final

**What:** 4 functions (one per cell) × 4 conditions × 100 runs = 1,600 suites in `runs_deep/`, with the same frozen prompts and settings as the main study. About $25.

**Why:** the main study has 3 runs per function and condition. This checks whether 3-run differences hold up with 100 runs.

**Functions** (picked without looking at which condition passed): at least 5 mutants, passed 3–9 of their 12 main-run suites, and in each cell the one closest to 6/12 (ties: most mutants).

| Cell | Function             | Main run: passing | Mutants | On-target hints |
| ---- | -------------------- | ----------------- | ------- | --------------- |
| LL   | `node-restify-LL2` | 5/12              | 19      | C, O, C+O       |
| LH   | `preact-LH2`       | 7/12              | 30      | C               |
| HL   | `webpack-HL3`      | 7/12              | 13      | O               |
| HH   | `svelte-HH2`       | 6/12              | 9       | none            |

**Rules:**

- **Main measure:** pass rate. Mutation score is secondary (these functions barely varied in the main run).
- **Analysis:** `pipeline/analyze_deep.py`, each function on its own; Holm across the 3 hints per function; confidence intervals reported first.
- **Stopping:** all 1,600 in one batch, analyzed once, no runs added afterwards.
- **Failures:** same as the main study (#2, #8, #11). A harness fix means re-running every condition.
- **Setup:** same machine and Node version as the main run (#9). `runs_deep/` is committed like `runs/`.

**Limits:** says nothing about other functions and doesn't change RQ1–RQ3. Reported as exploratory (appendix).

| Name    | Preference            | Why                                                                                                                     |
| ------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Colin   |                       |                                                                                                                         |
| Tasha   | 4 × 100, rules above | Enough runs to catch a ~20-point pass-rate gap per function, with one function per cell for an on/off-target comparison |
| Gurleen |                       |                                                                                                                         |

**Agreed choice:** 4 × 100 with the rules above (Tasha, Nov 26). Colin and Gurleen hadn't given input before generation and due to timeline and it being exploratory / doesn't change RQ1–RQ3.

## 17. Function-specific hints (round 2)

### Status: Final

**Why:** Dr. Alimadadi's feedback (Nov 27th): the C and O hints are one fixed sentence per dimension (#13, option A), so they may be too generic to help. Round 1 results had already been seen when this was proposed. Round 1 (prompts, generated tests, results and #13) stays frozen and is tagged `round1-frozen`; round 2 is an extension and is reported as one.

**Carried over from round 1:** model and settings (#1, #2), context shown (#3), entry points (#4), one shot (#7), combining repeats (#8), Node (#9), `all_pass` only (#11). Hints state facts only, never expected behaviour. Prompts are committed before generation.

| Question                                 | Options                                                                                                                                       | Suggested                                                                                                                   |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **How many new conditions**        | A. One `spec_hint` listing every C and O fact found (72 × 3 = 216 suites) · B. `c_spec`, `o_spec`, `co_spec` (648 suites)           | A: `spec_hint` vs. `co_hint` covers the same dimensions, so only the wording's specificity differs                      |
| **Where the facts come from**      | A. Patch the paper's analyzer (on a branch) to keep the names it already finds, not just counts · B. A separate script that copies its rules | A, and check that every score still matches `TS/outputs/outputs_v4` exactly, so the facts come from the paper's own rules |
| **Functions with no barrier** (HH) | A. State the facts anyway (e.g. "all inputs come through its 2 parameters; returns a value") · B. "No major barriers were found."            | A: honest, and keeps hint lengths closer                                                                                    |
| **Time-gap check**                 | A. Re-generate `plain` for 12 functions (2 per repo, seed 479; 36 suites) and compare with round 1 · B. Note it as a limitation only       | A: cheap, and answers "did the model change between rounds?"                                                                |

**Hint template (draft):**

```
What a static analysis found about this function:
- Controllability: takes 2 parameters; reads outer variables `cache`, `opts`; uses imports `path`, `Resolver`; creates `new Resolver()` itself.
- Observability: returns no value; assigns to outer variable `state`; writes to the DOM (`innerHTML`).
```

Each line only lists what the analyzer detects: parameters, globals, closure variables, imports, `new` calls (C); return value, console output, I/O and DOM writes, assignments to outer variables (O). Known quirk carried over from #15: returns inside nested functions count toward the outer function, so "returns a value" can be wrong in a few cases. These are listed in the sample notes.

**Amendment (Dec 2, before round 2 generation): one hint-only rule beyond the paper's analyzer.** The paper's O measure doesn't see effects that go through the function's own parameters or `this`, so 32 of the 36 O-low functions had nothing specific to say beyond "returns no value". The analyzer patch also records these as `inputWriteNames`: property assignments, `++`/`--` and `delete` on a parameter or on the function's own `this`, and calls to the built-in mutating methods of Array, Map and Set (`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`, `set`, `add`, `delete`, `clear`, matched by method name). They're used only in the hint text, worded as "changes its inputs or `this`: …". No score, cell or sample changes, re-checked with `scripts/check_names_run.py`. Agreed by Tasha after reviewing the extracted facts against Dr. Alimadadi's point 1 (hints should be specific about the hidden aspects of the code).

**Checks before generation:**

- `git diff prompts/manifest.csv` shows only added `spec_hint` rows; the 288 round 1 prompts are byte-identical
- Hint lengths reported by `hints.py --dry-run`

**RQ3 (specificity, round 2):** Does a function-specific hint beat the generic one?

- `spec_hint` vs. `co_hint`, and `spec_hint` vs. `plain`, on functions with at least one barrier (LL + LH + HL, n = 54), for mutation score and execution success
- Two-sided paired Wilcoxon, Holm within RQ3 (4 tests), effect sizes as in #14
- Extra (uncorrected): per cell, HH as a no-barrier baseline, leave-one-repo-out

| Name    | Preference                                                                                    | Why                                                                                                                                                                                                                                                                                                                                                                  |
| ------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | A, A, A, A                                                                                    | I believe that it's overall more beneficial for us to be honest, but also make the rounds cheap. We're already spending a decent amount of time generating the results as is. Keep justifiable approaches, minmax truthfulness and usefulness of outcomes                                                                                                            |
| Tasha   | A, A, A, A (12 functions: the 4 deep-run ones plus 8 drawn with seed 479, at most 2 per repo) | One new condition changes only the wording, so the comparison with `co_hint` is clean. Patching the analyzer, with the scores-match check, ties every fact to the paper's rules. Stating facts for HH keeps hints honest and similar in length. The 4 deep-run functions already have 100 plain runs, so they're the strongest check that the model hasn't changed |
| Gurleen |                                                                                               |                                                                                                                                                                                                                                                                                                                                                                      |

**Agreed choice:** A, A, A, A (Colin and Tasha, Dec 2). The time-gap check uses 12 functions: the 4 deep-run functions (#16), which already have 100 `plain` runs each, plus 8 drawn with seed 479, at most 2 per repo. Gurleen was given until Dec 2 to give input; none received.

**Time-gap functions** (`scripts/pick_timegap.py`, seed 479, drawn Dec 2 before any round 2 generation): the 4 deep-run functions (`node-restify-LL2`, `preact-LH2`, `svelte-HH2`, `webpack-HL3`) plus `node-restify-HH2`, `parcel-HH3`, `parcel-HL2`, `preact-HH1`, `prettier-HL2`, `prettier-HL4`, `svelte-HH3`, `webpack-HH3`. Exactly 2 per repo across all 12. By cell: 6 HH, 4 HL, 1 LH, 1 LL. The rule balances repos, not cells, and the draw is kept as is. Generated with the frozen `plain` prompts into `runs_timegap/`, so round 1's `runs/` is never touched.

**Time-gap comparison** (fixed before generation): per-function pass share, round 1 `plain` vs time-gap `plain`, on all 12 functions, two-sided paired Wilcoxon (as in #14). For each deep-run function, the probability of the new pass count given its 100-run pass rate (binomial), flagged if below 0.05. Mutation scores are shown side by side without a test. If either check flags a change, RQ3 (`spec_hint` generated now vs `co_hint` generated in round 1) is reported as possibly affected by the time gap; nothing is re-generated.

**Hint wording** (`pipeline/spec_hints.py`, written to `data/hints_spec.csv`). Intro line "What a static analysis found about this function:", then one Controllability and one Observability line built from `data/spec_facts_co.csv`. Categories with nothing in them are left out; lists are not capped.


| Fact | Wording |
|---|---|
| params | "takes N parameters" / "takes 1 parameter" / "takes no parameters" |
| `arguments` (listed by the analyzer as a global) | "reads its inputs through `arguments` instead of named parameters" |
| imports | "uses imported names: …" |
| closures | "uses names defined outside the function in its file: …" (also covers type names, top-level `require`s and the function's own name) |
| other globals | "uses globals: …" |
| newables | "creates its own instances with `new`: …" |
| no outside names | "uses no names from outside the function" |
| has_return | "returns a value" / "returns no value" |
| logs | "logs to the console (N calls)" |
| hidden_writes | "assigns to outer variables: …" |
| io_writes | "uses I/O or DOM APIs: …" (the analyzer also counts reads like `fs.stat`) |
| input_writes | "changes its inputs or `this`: …" (method calls shown as `stack.push(…)`; anything already listed under I/O isn't repeated) |
| no return and no O facts | "returns no value; no changes to its inputs, outer variables, I/O or DOM calls were found" |


## 18. TestPilot-aligned measures

### Status: Final

**Why:** Dr. Alimadadi's feedback (Nov 27th): justify why we don't build on established work. TestPilot (Schäfer et al., arXiv 2302.06527; IEEE Xplore 10329992) is the standard published LLM test generator for JavaScript.

**Why we don't use TestPilot directly:**

- It only tests functions the package exposes: it loads the package's main module and walks its exports; other functions are ignored (§II-A). At least 27 of our 72 aren't reachable that way.
- It re-prompts the model with a failing test's error message (`RetryWithError`, §II-A), so execution success would measure "after re-prompting", not the prompt alone (#7).
- It doesn't measure mutation score, our main outcome (RQ1); it reports coverage, pass rate and non-trivial assertions.
- The tool is archived (Feb 2025) and calls an OpenAI Codex-style endpoint, so using it with Claude would mean porting it.

**What we borrow:** its measures, reported alongside ours for every condition, computed from existing files:

| TestPilot measure (paper's definition)                                                                                                                                | Our version                                                                                                                           | Same or approximate               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Pass rate: share of generated tests that pass; timeouts, crashes and syntax errors count as failures (§II, §IV-A)                                                   | `passed` / (`passed` + `failed`) in `exec.json`; suites that don't load count as failed                                       | Close                             |
| Statement and branch coverage, Istanbul/nyc, passing tests only (§III)                                                                                               | (`mutants` − `no_coverage`) / `mutants` in `mutation.json`, `all_pass` suites only                                         | Proxy: mutants reached, not lines |
| Non-trivial assertions: an assertion depending on the package under test, found by CodeQL backward slicing; reported as the share of tests with at least one (§IV-C) | Simpler rule to be fixed here before computing, e.g. "the assertion uses a value returned by, or state changed by, the target module" | Dropped (see Agreed choice)                       |

**Citation:** Schäfer, Nadi, Eghbali, Tip, *An Empirical Evaluation of Using Large Language Models for Automated Unit Test Generation*, arXiv 2302.06527; IEEE Xplore document 10329992 (journal, volume and issue to confirm).

| Question                     | Options                                                                            | Suggested |
| ---------------------------- | ---------------------------------------------------------------------------------- | --------- |
| **How to report them** | A. Descriptive only · B. Same paired tests as #14, labelled extra and uncorrected | B         |
| **If short on time**   | Drop the non-trivial assertion count first                                         | —        |

| Name    | Preference                                                       | Why                                                                                                                                                                                                                                                                                                                                                                 |
| ------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | B for report, drop if short on time                              | We already have the tests, no harm in continuing with the same ones as #14 since it allows us to quantatively justify our approach                                                                                                                                                                                                                                 |
| Tasha   | B for pass rate and mutants reached; drop non-trivial assertions | The paired tests already exist in `analyze.py`, so B costs little and lets us say whether the pattern holds on TestPilot's measures. Matching their non-trivial assertion check needs CodeQL, and a homemade version would be easy to question. Mutation score already covers it better: a test can only catch a planted bug if its assertions depend on the code |
| Gurleen |                                                                  |                                                                                                                                                                                                                                                                                                                                                                     |

**Agreed choice:** B: TestPilot's pass rate and mutants reached are reported with the same paired tests as #14, labelled extra and uncorrected. Non-trivial assertions are dropped: the team is short on time, which meets Colin's condition for dropping them, and matching TestPilot's check would need CodeQL. Mutation score already covers it: a test can only catch a planted bug if its assertions depend on the code (Colin and Tasha, Dec 2). Gurleen was given until Dec 2 to give input; none received.

## 19. Cut-off robustness checks

### Status: Final

**Why:** Dr. Alimadadi's feedback (Nov 27th): the C cut-offs (bottom and top 20%) and the O split (exactly 0 vs. exactly 1) are conventions and need a justification.

**Limit:** the sample only has functions at the extremes of C, so the results can't be re-tested at looser cut-offs (25%, 33%) without new functions.

**Checks (all labelled robustness, not corrected):**

- **Stricter cut-off:** re-run the C comparisons using only functions in the corpus's bottom 10% of C (found the same way as the 0.5556 cut-off, #15)
- **Sliding scale:** Spearman correlation between each C-low function's hint gain (`c_hint` − `plain`) and its `C_norm`
- **Method citation:** comparing the extremes is an established design (Preacher et al., 2005, *Psychological Methods*), which also notes it can make effects look larger. Stated as a limitation
- **O split:** justified by the corpus distribution (~46% score 0, ~50% score 1), which leaves no middle to cut

| Name    | Preference                                                                                                                        | Why                                                                                                                                                                                                        |
| ------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colin   | All of the four robustness checks                                                                                                 | If we're able to achieve stronger robustness and justification without the need to revamp newer runs then I believe it is a good idea to use all 4                                                         |
| Tasha   | All four checks; stricter cut-off without a significance test if fewer than 10 functions qualify; sliding scale within C-low only | Covers the feedback without new runs. A test on a handful of functions wouldn't mean anything, so small groups get numbers only. Across all 72 the sliding scale would just compare the two extremes again |
| Gurleen |                                                                                                                                   |                                                                                                                                                                                                            |

**Agreed choice:** all four checks (Colin and Tasha, Dec 2). The sliding scale is within C-low functions, as written above. Reporting detail (Tasha): if fewer than 10 functions qualify for the stricter cut-off, the numbers are shown without a significance test. Gurleen was given until Dec 2 to give input; none received.

---

## Change log

| Date          | Decision                   | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Who          |
| ------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| November 20th | 2, 4, 5, 6, 7, 8, 9, 10    | Finalized answers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Colin, Tasha |
| November 20th | 2, 4, 5, 9, 10             | Added the details: max tokens, entry-point fallback, the full hint rule, exact Node version, TypeScript decided by the team                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Tasha        |
| November 20th | 8, 11, 12                  | Clarified #8; proposed #11 (which suites get mutation-tested) and #12 (prompt and analysis details); earlier decisions marked Final                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Tasha        |
| November 20th | 2, 4, 12                   | Recorded the entry-point lookup (38 functions, 1 fallback) and the truncation file; added the demo example to #12                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Tasha        |
| November 25th | 1, 2, 3, 4, 11, 12         | Before the scope change: model set to `claude-sonnet-5-5` via the Batch API (replaced `claude-opus-5-5` for cost; effort `high`); max tokens 8,000 → 16,000; refusals and `no_code` count as failed, API-side failures are re-sent; option C context with the entry point's code (≤ 80 lines); `all_pass` only; per-group generic text, guided − generic, Holm                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Tasha        |
| November 25th | 0, 4, 5, 6, 12, 13, 14, 15 | Scope narrowed to C and O after discussing with Dr. Alimadadi: 4 conditions (plain, C, O, C+O), generic dropped; #5, #6 and #12 archived; #13 and #14 proposed; new 72-function C × O sample with extra filters, verified 72/72 (#15); 27 hand-traced entry points with an on-require case, notes kept internal (#4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Tasha        |
| November 25th | 13, 14                     | Hints set to A + ii (same barrier sentence; honest "none found" line); C+O merges both; RQ3 reworded as an effect-size comparison                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Tasha        |
| November 26th | 1, 3, 11, 13, 14           | Freeze: #14 set to the Wilcoxon set (two-sided, Holm per RQ, RQ2 = share of passing runs, effect sizes and power stated); #1, #3, #11 and #13 marked Final; prompts committed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Tasha        |
| November 26th | 2                          | After generation (848 + 16 suites): 9 suites truncated at 16,000 tokens, all `parcel-HL2`, counted as failed per #2 and not re-run. `prettier-HL1` `c_hint` r3 has two code blocks (a test file, then a corrected one), so the frozen extraction rule (first fence to last fence) put both, plus the note between them, in `test.js`. Left as is so the rule is the same for all 864; both are noted as limitations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Tasha        |
| November 26th | 2, 9                       | Harness fixes after stage 4, before any mutation testing; prompts and generated tests unchanged, all conditions re-run the same way. (a) prettier: `run_tests.py` now uses the same Jest runner and Node flags as Stryker (`jest.tgtg.config.mjs`); it had been using prettier's `jest-light-runner`, where the `@jest/globals` import the prompt asks for fails. (b) parcel: the native module doesn't compile at our commit (upstream work in progress), so the prebuilt `@parcel/rust-darwin-arm64@2.16.3` is installed in `node_modules`; without it every test importing parcel's core failed to load. (c) `mocha_json.cjs` now records non-`Error` load errors. prettier and parcel stage 4 re-run                                                                                                                                                                                                       | Tasha        |
| November 26th | 2, 8                       | Stryker finished: 605 passing suites, 604 scored, 0 with mutants outside the function. `node-restify-HL1` `o_hint` r1 passed stage 4 but failed Stryker's first run: the test rebuilds the function from its source text with `new Function`, so it can't see Stryker's mutant switches. Left as is under #8: no mutation score, counts as 0 in the secondary measure. Noted as a limitation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Tasha        |
| November 26th | 2, 9                       | Harness fix found while reviewing the first analysis output (results before the fix are in commit `b9a0959`). preact's `vitest.tgtg.config.mjs` had no aliases, so any file importing `preact` or `preact/hooks` by package name failed to load, because `dist/` is never built in our checkout. This hit 37 generated test files and 3 sampled source files (devtools, compat render, hooks) in every condition; preact-LL1 and preact-HH1 had no loadable runs. Added the same `src/` aliases preact's own Vitest config uses. Prompts and generated tests unchanged; all 144 preact suites re-run through stage 4, Stryker run on the 26 newly passing ones. Conclusions unchanged. Remaining preact failures are test mistakes and left as is: 6 runs ask for `jsdom`, which isn't installed (shown as `no_tests`; counted as failed either way), and 3 HH1 runs hit a circular import from their import order | Tasha        |
| November 26th | 16                         | Deep-repeat check set: 4 functions × 100 runs, one per cell, picked by overall main-run pass count; marked Final before generation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Tasha        |
| November 26th | 16                         | Deep-run generation: 1,600 suites, all `ok`, $19.96. 5 responses (webpack-HL3 plain r68, c_hint r25 and r88, o_hint r89; node-restify-LL2 c_hint r24) contain a test file, a self-correction note, then a second file; left as is under the frozen extraction rule (#2), same as `prettier-HL1` in the main run                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Tasha        |
| November 27th | 16                         | Deep-run stage 4: 994 `all_pass`, 597 `some_fail`, 9 `load_error` (5 two-file responses; 4 preact-LH2 tests import preact's default-exported `options` by name), all counted as failed per #2. Stryker: 994/994 scored, 0 outside the function                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Tasha        |
| November 30th | 17, 18, 19                 | Proposed after Dr. Alimadadi's feedback (Nov 27): function-specific hints as a round-2 condition with RQ4 (#17), TestPilot-aligned measures and why we don't use TestPilot directly (#18), cut-off robustness checks (#19). Numbered after the deep-repeat check (#16), which was decided first. Round 1 results had already been seen; round 1 prompts, tests, results and decisions are unchanged and tagged `round1-frozen`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Tasha        |
| November 30th | 14, 17                     | RQs regrouped for presentation only: old RQ1 (mutation) and RQ2 (execution) become RQ1(a) and RQ1(b); old RQ3 becomes RQ2; the proposed RQ4 (#17) becomes RQ3. Every test and Holm group in #14 is unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Tasha        |
| December 2nd | 17, 18, 19 | Locked where Colin and Tasha agree: #17 A, A, A, A (time-gap: the 4 deep-run functions plus 8 drawn with seed 479); #18 B for pass rate and mutants reached, non-trivial assertions dropped (short on time, Colin's condition); #19 all four checks. #17's RQ4 relabelled RQ3 to match the regrouped RQs | Tasha |
| December 2nd | 17 | Analyzer patch (keeps the names behind the C and O counts; saved as `data/analyzer_keep_names.patch`, local branch `tgtg/keep-names` in TS/) checked against the paper's released scores on the 6 repos with `scripts/check_names_run.py`: 0 changed C or O scores across all shared functions, and 72/72 sampled functions found and unchanged. parcel has 96 paper functions not found and 176 extra, and preact 1 extra, from the commit reconstruction (SETUP.md) | Tasha |
| December 2nd | 17 | Hint-only O rule (amendment in #17) checked: the `names_v2` run still has 0 changed C or O scores and 72/72 sampled functions unchanged. O-low functions with at least one specific O fact went from 4 to 18 of 36 (LL 11/18, HL 7/18). The other 18 have their effects through calls to other functions, through properties of outer variables, or through local copies of their inputs, which a per-function rule doesn't follow. Rule frozen as is. Facts written to `data/spec_facts_co.csv` | Tasha |
| December 2nd | 17 | Time-gap functions drawn with `scripts/pick_timegap.py` (seed 479, 2 per repo across all 12, deep-run functions included): node-restify-HH2, parcel-HH3, parcel-HL2, preact-HH1, prettier-HL2, prettier-HL4, svelte-HH3, webpack-HH3. Comparison rule fixed before generation | Tasha |
| December 2nd | 2, 17 | Round 2 generation from tag `freeze-2026-12-02`. `spec_hint`: 216 suites (215 ok, 1 truncated: `parcel-HL2` r1), $3.32. Time-gap `plain` in `runs_timegap/`: 36 suites (34 ok, 2 truncated: `parcel-HL2` r1 and r3; round 1 `plain` had 1 of 3), $0.59. Truncated suites counted as failed per #2 and not re-run. `prettier-HL1` `spec_hint` r2 has two code blocks (a test file, a correction note, then a second file); left as is under the frozen extraction rule, same as round 1 | Tasha |
| December 2nd | 2, 8, 17 | Round 2 stages 4 and 5. `spec_hint` (216): 162 `all_pass`, 50 `some_fail`, 2 `load_error` (`prettier-HL1` r2, the two-code-block response; `prettier-HH1` r3 imports a default export that doesn't exist), 1 `no_tests` (`preact-HH3` r1 asks for `jsdom`, same as round 1), 1 truncated. Stryker: 159/162 scored, 0 with mutants outside the function; `node-restify-HL1` r1–r3 `dry_run_failed` because all 3 rebuild the function from its source text with `new Function` (same cause as round 1's `o_hint` r1), left as is under #8. Time-gap `plain` (36): 27 `all_pass`, 7 `some_fail`, 2 truncated; Stryker 27/27 scored. Stryker pilot check re-run: 6/6 OK | Tasha |
| December 3rd | 18, 19 | Extra checks (`pipeline/analyze_extra.py`; imports `analyze.py`'s helpers, which are unchanged, and the sampler's `load_corpus` and `percentile`). #18: TestPilot pass rate and mutants reached show no detectable difference in any #14 or RQ3 comparison (all p > 0.17); mutants reached is 1.00 in HL and HH and 0.91–0.97 in LL and LH, so it barely separates conditions. #19: the corpus reproduces the 0.5556 cut-off; bottom 10% is C_norm ≤ 0.3333, which 14 of 36 C-low functions meet (7 LL, 7 LH); C hint − plain on execution success n = 14, mean +0.05, p = 0.75; mutation score (n = 9) and C+O (n = 4 and 7) shown without a test. Sliding scale within C-low: ρ = −0.06 (mutation, p = 0.79) and −0.04 (execution, p = 0.81). O split confirmed: 46.1% at 0, 50.4% at 1, 3.5% in between (336,994 functions) | Tasha |
