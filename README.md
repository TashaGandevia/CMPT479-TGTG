# Testability-Guided Test Generation
**CMPT479 (D100) | Fall 2026 | SFU**

**Instructor**: Dr Saba Alimadadi

**Team**: Colin Sun, Tasha Gandevia, Gurleen Kang

## What this project looks at
LLM-written unit tests often *run* code without really *checking* it. TGTG tests whether telling the LLM **why a function is hard to test** (taken from a static testability score) before it writes tests makes those tests **catch more bugs** and **run successfully more often**.

## The paper we build on
Mirzaei & Alimadad, *Characterizing Structural Testability in JavaScript: An Empirical Study*, TODO (link to paper, link to repo)

- Static, AST-based analyzer (Node/TypeScript, `@babel/parser` + `@babel/traverse`). It never runs tests.
- Scores every function on **7 dimensions**: Controllability (`C`), Observability (`O`), Branching Complexity (`BC`), Async Complexity (`AC`), Event-driven Complexity (`EC`), Encapsulation Level/hidden state (`EL`), Side-Effect Index (`SEI`).
- The dimensions are normalized to \[0, 1\] across the **whole corpus** (5th/95th percentile winsorizing), with directions aligned so **higher = easier to test**, then averaged into a **Composite Testability Score** (`CTS`).
- Low-CTS = bottom 20% of all ~337K functions in 30 projects (global threshold).
- The paper groups low-CTS functions into 5 archetypes (k-means): async coordination, side-effect-dominated, branching-intensive, opaque async, structurally unobservable (the largest group, ~39%).
- The paper explicitly says CTS is not validated as a predictor of testing effectiveness, and names test generation as future work. **That gap is our project.**

## Research Questions
1. **RQ1 (primary)**: Does testability context improve the fault-detection ability of LLM-generated tests? Measured by mutation score. Also: is the improvement larger for low-CTS than high-CTS functions?
2. **RQ2**: Does testability context increase the proportion of generated tests that execute successfully, meaning they reach and evaluate their assertions without setup errors, unresolved dependencies or unexpected runtime exceptions?

**Possible outcomes, all reportable:** (1) mutation scores rise = stronger tests; (2) execution success rises but mutation scores stay flat = easier to run but not better at catching bugs; (3) neither improves = limited benefit
