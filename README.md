# Testability-Guided Test Generation
**CMPT479 (D100) | Fall 2026 | SFU**

**Instructor**: Dr Saba Alimadadi

**Team**: Colin Sun, Tasha Gandevia, Gurleen Kang

## What this project looks at
LLM-written unit tests often *run* code without really *checking* it. TGTG tests whether telling the LLM **why a function is hard to test** (taken from a static testability score) before it writes tests makes those tests **catch more bugs** and **run successfully more often**.

## The paper we build on
Mirzaei & Alimadadi, *Characterizing Structural Testability in JavaScript: An Empirical Study*, [Paper](https://arxiv.org/abs/2607.24965) and [Repo](https://github.com/SEatSFU/JSTestabilityStudy)

- Static, AST-based analyzer (Node/TypeScript, `@babel/parser` + `@babel/traverse`). It never runs tests.
- Scores every function on **7 dimensions**: Controllability (`C`), Observability (`O`), Branching Complexity (`BC`), Async Complexity (`AC`), Event-driven Complexity (`EC`), Encapsulation Level/hidden state (`EL`), Side-Effect Index (`SEI`).
- The dimensions are normalized to \[0, 1\] across the **whole corpus** (5th/95th percentile winsorizing), with directions aligned so **higher = easier to test**, then averaged into a **Composite Testability Score** (`CTS`).
- Low-CTS = bottom 20% of all ~337K functions in 30 projects (global threshold).
- The paper groups low-CTS functions into 5 archetypes (k-means): async coordination, side-effect-dominated, branching-intensive, opaque async, structurally unobservable (the largest group, ~39%).
- The paper explicitly says CTS is not validated as a predictor of testing effectiveness, and names test generation as future work. **That gap is our project.**

## Research Questions
1. **RQ1 (primary)**: Does testability context improve the fault-detection ability of LLM-generated tests? Measured by mutation score, comparing a plain prompt with a prompt that adds CTS-derived hints. Two follow-ups:
    - Is the improvement larger for low-CTS than high-CTS functions?
    - Does the improvement come from the CTS-specific information, or just from a longer, testing-focused prompt? A third **generic-advice** prompt of similar length separates the two.
2. **RQ2**: Does testability context increase the proportion of generated tests that execute successfully, meaning they reach and evaluate their assertions without setup errors, unresolved dependencies or unexpected runtime exceptions?

**Possible outcomes, all reportable:** (1) mutation scores rise = stronger tests; (2) execution success rises but mutation scores stay flat = easier to run but not better at catching bugs; (3) neither improves = limited benefit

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

| | Original Plan     | Current Plan                                                   |
|---|-------------------|----------------------------------------------------------------|
| Repositories | 8                 | **6**: prettier, parcel, svelte, webpack, node-restify, preact |
| Functions per repo | 6 low + 6 high    | **8 low + 8 high**                                             |
| Total sample | 96 (48 per group) | **96 (48 per group)**, unchanged                               |

The sample is drawn by `scripts/sample_functions.py` with a fixed seed (479), so anyone can reproduce it.

### Risks and how we handle them

| Risk | What it means | Mitigation |
|---|---|---|
| **Fewer repositories** | Results may generalize less, and one repo has more influence | No repo is more than ~17% of the sample. We report results **per repo** and re-run the main test **leaving out one repo at a time** |
| **Small candidate pools** | webpack, node-restify and preact have only 11–19 eligible functions per group, so our 8 are a large share of what's available | Selection is still random with a fixed seed. We report pool sizes alongside results |
| **Functions clustered in one file** | 6 of webpack's 8 low-CTS functions come from `lib/buildChunkGraph.js` | We note it as a limitation and check whether webpack drives the results (leave-one-repo-out) |
| **No backup repositories** | If a repo can't be set up, there's no ready replacement | Pilots run in Week 1 to catch setup problems early. If one fails, its functions are redistributed across the others |
| **TypeScript excluded** | We may miss newer, TypeScript-heavy code | Decided by the team (JavaScript only) given the deadline; listed as future work |
| **Filter choices are judgment calls** | Changing filters could, in principle, shape the results | All filters are written in the sampler script, documented, and fixed **before** any tests are generated or results are seen |
| **Functions with very few mutants** | Short functions (e.g. a 3-line function with 1 mutant) can only score 0% or 100%, which adds noise to paired tests | Kept in the sample (it stays frozen). Mutant counts are reported with every score, and the paired test is repeated with functions weighted by mutant count as a robustness check |

## Project files

| File | What's in it |
|---|---|
| [`DECISIONS.md`](DECISIONS.md) | Every methodology decision, its options and who chose what |
| [`SETUP.md`](SETUP.md) | Cloning the repos, checking out the verified commits, checking the sample |
| [`pilot/README.md`](pilot/README.md) | The StrykerJS pilot: configs, per-repo setup, findings |
| [`pipeline/README.md`](pipeline/README.md) | The scripts that turn the sample into results, and how to run them |

## Current blockers

[`DECISIONS.md`](DECISIONS.md) needs answers for the following in order to continue:

| # | Decision | Blocking |
|---|---|---| 
| 1 | Exact model and date | `generate.py` |
| 3 | What code the LLM sees | `build_prompts.py` |
| 11 | Which suites get mutation-tested | Mapped around using, but needs confirmation |
| 12 | Generic prompt length, guided vs. generic comparison, multiple-test correction | Prompt length blocks `build_prompts.py`; the rest only affects analysis |

