# Testability-Guided Test Generation
**CMPT479 (D100) | Fall 2026 | SFU**

**Instructor**: Dr Saba Alimadadi

**Team**: Colin Sun, Tasha Gandevia, Gurleen Kang

## What this project looks at
LLM-written unit tests often *run* code without really *checking* it. TGTG tests whether telling the LLM **why a function is hard to test** before it writes tests makes those tests **catch more bugs** and **run successfully more often**.

We focus on two testability dimensions from the paper below:
- **Controllability (C):** can a test *set up* the function? Low when it depends on globals, closure variables, imports or objects it creates itself.
- **Observability (O):** can a test *see* what the function did? Low when it returns nothing or changes state a test can't read.

The prompt gives the LLM a hint about C, about O, about both, or no hint at all.

## The paper we build on
Mirzaei & Alimadadi, *Characterizing Structural Testability in JavaScript: An Empirical Study*, [Paper](https://arxiv.org/abs/2607.24965) and [Repo](https://github.com/SEatSFU/JSTestabilityStudy)

- Static, AST-based analyzer (Node/TypeScript, `@babel/parser` + `@babel/traverse`). It never runs tests.
- Scores every function on **7 dimensions**: Controllability (`C`), Observability (`O`), Branching Complexity (`BC`), Async Complexity (`AC`), Event-driven Complexity (`EC`), Encapsulation Level/hidden state (`EL`), Side-Effect Index (`SEI`).
- The dimensions are normalized to \[0, 1\] across the **whole corpus** (5th/95th percentile winsorizing), with directions aligned so **higher = easier to test**, then averaged into a **Composite Testability Score** (`CTS`).
- The paper groups low-CTS functions into 5 archetypes (k-means); the largest (~39%) is **structurally unobservable**.
- The paper explicitly says CTS is not validated as a predictor of testing effectiveness, and names test generation as future work. **That gap is our project.**

## Research Questions
1. **RQ1 (effect):** Does a controllability hint, an observability hint, or both improve LLM-generated tests over a plain prompt, on functions with that barrier? Measured by (a) **mutation score** and (b) **execution success**: the share of runs where every generated test passes, without setup errors, unresolved dependencies or unexpected runtime exceptions.
2. **RQ2 (matching):** Is a hint's gain over plain larger on functions with the matching barrier than on functions without it? Same two measures.
3. **RQ3 (specificity, round 2):** Does a hint that names the function's specific barriers (e.g. "reads outer variable `cache`") beat the generic hint? Same two measures.

**Hypotheses, stated before generation:** C hints mainly help execution success (setup and mocking); O hints mainly help mutation score (what to assert on); C+O is at least as good as either hint alone on functions low in both.

**Possible outcomes, all reportable:** (1) mutation scores rise = stronger tests; (2) execution success rises but mutation scores stay flat = easier to run but not better at catching bugs; (3) neither improves = limited benefit; (4) a hint helps only where its barrier exists = the information itself matters, not just a longer prompt.

## Study design

### Conditions
Every function gets all four prompts. They're identical except for one "Testing notes" section ([`DECISIONS.md`](DECISIONS.md) #13):

| Condition | Testing notes |
|---|---|
| `plain` | none |
| `c_hint` | a controllability hint |
| `o_hint` | an observability hint |
| `co_hint` | both |

A function low on a dimension gets that dimension's barrier sentence. A function that isn't gets "No major … barriers were found." Hints describe barriers, never expected behaviour.

### Sample
**72 functions** from 6 repositories, in 4 cells of 18 (#15):

| Cell | Controllability | Observability |
|---|---|---|
| `LL` | low | low |
| `LH` | low | high |
| `HL` | high | low |
| `HH` | high | high |

- **C cut-offs** come from the whole corpus: low ≤ 0.5556 (bottom 20%), high ≥ 0.8778 (top 20%).
- **O** is nearly binary in the paper's data, so low = exactly 0 and high = exactly 1.
- **3 functions per repo per cell**, seed 479; short cells are topped up from prettier, parcel and svelte (5 top-ups in total).
- Drawn by `scripts/sample_functions.py --mode co`. All 72 were verified against the repos' commits.

### Evaluation
- **Generation:** `claude-sonnet-5-5`, 3 tests per function per condition, one shot (864 requests).
- **Mutation testing:** StrykerJS mutates only the target function's lines and runs only the generated test file.
- **Analysis:** two-sided paired Wilcoxon signed-rank on each hint minus plain, on the functions the hint targets (n = 36, or 18 for C+O); Mann–Whitney for specificity; Holm correction within each RQ; effect sizes with 95% CIs; per-repo and leave-one-repo-out checks ([`DECISIONS.md`](DECISIONS.md) #14).

## Scope change (Nov 25)
The original design compared a plain prompt, a generic-advice prompt and a prompt with hints on the 1–3 weakest of all 7 dimensions, on 96 functions split by overall CTS. After discussing with Dr. Alimadadi, we narrowed it to **controllability and observability** and re-drew the sample by C and O. See [`DECISIONS.md`](DECISIONS.md) #0.

## Repository selection: why 6 instead of 8

### What happened
The original plan used **8 repositories** from the paper's corpus. When we checked the functions our sampler picked, some of them weren't real library code:

- **eslint:** every hard-to-test (low-CTS) function came from maintainer scripts and the command-line entry point (`tools/`, `bin/`), not the linter itself.
- **babel:** every low-CTS function came from **generated** runtime helpers, built automatically from other source files.

Testing that kind of code wouldn't tell us anything about real application code, so we tightened the sampler to also skip tooling, CLI, setup, demo, vendored (pre-compiled) and end-to-end test code.

After that, **babel and eslint had no eligible low-CTS functions left.** We looked for replacements, but they had the same problem:

| Candidate | Why it didn't work |
|---|---|
| cypress | Eligible functions were test specs and config files |
| lodash | Eligible functions were build scripts |
| vite | Eligible functions were demo apps in `playground/` |

The other JavaScript repos in the corpus either had too few eligible functions or are mostly TypeScript, which we currently exclude.

### What we decided
We chose **real library code over a higher repo count**:

| | Original plan | CTS design (archived) | Current (C × O) |
|---|---|---|---|
| Repositories | 8 | 6 | **6**: prettier, parcel, svelte, webpack, node-restify, preact |
| Per repo | 6 low + 6 high CTS | 8 low + 8 high CTS | **3 per C × O cell** (+ top-ups) |
| Total sample | 96 | 96 | **72** (18 per cell) |

The C × O draw also skips generated files, CLI and dev tooling, bundle-runtime code, and functions whose O score the analyzer gets wrong (concise arrows and generators, which return values without a `return` statement).

### Risks and how we handle them

| Risk | What it means | Mitigation |
|---|---|---|
| **Fewer repositories** | Results may generalize less, and one repo has more influence | No repo is more than ~19% of the sample (prettier and parcel, 14 of 72). We report results **per repo** and re-run the main tests **leaving out one repo at a time** |
| **Small candidate pools** | node-restify and webpack have only 1–5 eligible functions in some cells, so they contribute their whole pool there | Selection is still random with a fixed seed; short cells are topped up by a fixed rule. We report pool sizes alongside results |
| **Functions clustered in one file** | 2 of webpack's 3 LL functions come from `lib/buildChunkGraph.js` | Noted as a limitation; leave-one-repo-out checks whether webpack drives the results |
| **O is a coarse measure** | O is nearly binary, so "O-low" mostly means "returns nothing" | Stated as a limitation; mis-scored functions are excluded |
| **Other dimensions not controlled** | Cells may differ on branching, async, side effects, etc. | All 7 scores are recorded with the sample and reported as covariates |
| **Small samples per test** | 36 functions per single-hint test, 18 for C+O | Effect sizes and confidence intervals are reported with every test; null results are reported as "no detectable effect" |
| **TypeScript excluded** | We may miss newer, TypeScript-heavy code | Decided by the team (JavaScript only) given the deadline; listed as future work |
| **Filter choices are judgment calls** | Changing filters could, in principle, shape the results | All filters are written in the sampler script, documented, and fixed **before** any tests are generated or results are seen |
| **Functions with very few mutants** | Short functions (e.g. a 3-line function with 1 mutant) can only score 0% or 100%, which adds noise to paired tests | Kept in the sample. Mutant counts are reported with every score, and the paired tests are repeated with functions weighted by mutant count as a robustness check |
| **parcel's native module is from a release** | Our parcel commit is mid-refactor and its Rust bindings don't compile, so the 2.16.3 release binary is used | parcel's JS only calls 4 long-standing native functions (`Hash`, `Resolver`, `hashBuffer`, `hashString`); the binary is the same for every condition, and leave-one-repo-out checks parcel's influence |


## Project files

| File                                                 | What's in it |
|------------------------------------------------------|---|
| [`DECISIONS.md`](DECISIONS.md)                       | Every methodology decision, its options and who chose what |
| [`SETUP.md`](SETUP.md)                               | Cloning the repos, checking out the verified commits, checking the sample |
| [`pilot/README.md`](pilot/README.md)                 | The StrykerJS pilot: configs, per-repo setup, findings |
| [`pipeline/README.md`](pipeline/README.md)           | The scripts that turn the sample into results, and how to run them |
| [`data/tgtg_sample_co.csv`](data/tgtg_sample_co.csv) | The 72 sampled functions (C × O design) |
| [`data/entry_points_co.csv`](data/entry_points_co.csv) | How each non-exported function is reached, with hand-traced call chains |
| [`data/hints_co.csv`](data/hints_co.csv)             | The C, O and C+O hint for every function |

## Current blockers

None. Decisions were frozen on Nov 26 when the prompts were committed; generation is next.