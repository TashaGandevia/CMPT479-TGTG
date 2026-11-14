# StrykerJS Pilot

This folder tracks the pilot runs that check the evaluation step works in every repository before the main experiment.

**Goal:** for each of the 6 repositories (reduced from 8; see *Repository selection* in [`README.md`](../README.md)), confirm that StrykerJS can:
1. mutate **only one sampled function** (its line range), and
2. run **only one test file** (ours, not the project's own tests),

and record how long a run takes.

The pilot uses **one low-CTS function per repository** with a **hand-written** test. Low-CTS functions are used because they are the hardest case for setup (private functions, async code, events, hidden state).

Repo setup and commit verification are in [SETUP.md](../SETUP.md). The test files, configs and reports are saved here because `repos/` is not tracked by git.

**Result: all 6 pilots passed (8 Nov 2026).** No repositories needed replacing.

---

## Tracking

### Status

| # | Repo | Test runner | Package manager | Pilot function | Lines | Exported? | Status |
|---|---|---|---|---|---|---|---|
| 1 | node-restify | Mocha 7 | npm | `pauseStream` | 13–48 | No (via `pause()`) | Pass |
| 2 | prettier | Jest 30 | yarn 4 | `clearCache` | 57–59 | Yes | Pass |
| 3 | parcel | Mocha 8 | yarn 4 | `findAncestorFile` | 34–66 | Yes | Pass |
| 4 | svelte | Vitest 2 | pnpm 10 | `await_block` | 412–423 | Yes (as `await`) | Pass |
| 5 | webpack | Jest 30 | yarn 1 | `webpack` | 155–225 | Yes | Pass |
| 6 | preact | Vitest 3 | npm | `enqueueRender` | 207–218 | Yes | Pass |

**Status values:** Not started · In progress · Pass · Fail (write the reason in the repo's notes below).
**Pass** means Stryker mutated only the target function, ran only our test file, and produced a mutation score with no suspicious timeouts.

The pilot functions are all low-CTS rows from `data/tgtg_sample.csv`.

### Results

| Repo | Function | Tests | Mutants | Killed | Timeout | Survived | No cov. | Errors | Score | Runtime |
|---|---|---|---|---|---|---|---|---|---|---|
| node-restify | `pauseStream` | 3 | 21 | 16 | 0 | 4 | 1 | 0 | 76.19% | 2.0 s |
| prettier | `clearCache` | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 100.00% | 4.3 s |
| parcel | `findAncestorFile` | 7 | 22 | 20 | 2 | 0 | 0 | 0 | 100.00% | 4.2 s |
| svelte | `await_block` | 5 | 12 | 12 | 0 | 0 | 0 | 0 | 100.00% | 4.5 s |
| webpack | `webpack` | 11 | 45 | 35 | 0 | 8 | 2 | 0 | 77.78% | 26.0 s |
| preact | `enqueueRender` | 6 | 20 | 19 | 0 | 1 | 0 | 0 | 95.00% | 2.6 s |
| **Total** | | **34** | **121** | **103** | **2** | **13** | **3** | **0** | **86.78%** pooled · 91.50% mean | **43.6 s** |

- **Pooled** = all 121 mutants together: (103 + 2) ÷ 121. **Mean** = the average of the six per-function scores.
- These are **hand-written** tests, written knowing the code. They show that the setup works and are **not** a baseline for the LLM-generated tests.
- 2 of the 13 survivors are **equivalent mutants** (they can't change behaviour, so no test can kill them): `let watch = false → true` in webpack and `rerenderCount++ → rerenderCount--` in preact.

The raw numbers are in `pilot/results.csv`, one row per run, written by `summarize_report.py` (see step 6). Columns:

```
repo,function,group,mutants,killed,timeout,survived,no_coverage,errors,mutation_score,runtime_s
```

Mutation score is a percentage (0–100), calculated the same way Stryker does: (killed + timeout) ÷ (killed + timeout + survived + no coverage) × 100.

---

## Folder layout

```
pilot/
├── README.md                    ← this file
├── summarize_report.py          ← turns a Stryker report into a results.csv row
├── results.csv                  ← one row per pilot run
└── <repo>/
    ├── <function>.test.js       ← hand-written test
    ├── stryker.<function>.config.json
    ├── <function>.json          ← Stryker mutation report
    └── (vitest.tgtg.config.mjs, fixtures/ where needed)
```

---

## Process (same for every repo)

All commands start from `TGTG/` unless stated otherwise. Replace `<repo>`, `<function>`, `<file>`, `<start>` and `<end>` with the values from the status table.

**Before you start:**
- Exclude `TGTG/repos/` (or at least each repo's `.stryker-tmp/`) from IDE indexing, and run Stryker from a **separate terminal** (e.g. macOS Terminal), not the IDE's. Indexing Stryker's sandbox copies slows every run and can cause fake timeouts (see webpack).
- When copying commands, copy **only the command**, never the prompt (`repos/prettier > …`). zsh reads `>` as "write to file" and will overwrite files.
- Always run tools from the repo's own `node_modules/.bin/` (e.g. `./node_modules/.bin/stryker`), not `npx stryker`. If the local copy is missing, `npx` offers to install an unrelated old package called `stryker`.

### 1. Confirm the repo is on its verified commit

```bash
git -C repos/<repo> log -1 --format=%H
```

The hash should match the commit table in `SETUP.md`.

### 2. Install dependencies and StrykerJS

See the repo's block below for the exact commands. Each repo uses its own package manager and Stryker test-runner plugin. Installing Stryker changes that repo's `package.json`, which is fine because `repos/` is local only. Install Stryker with `-D`, **not** `--no-save`: a later `npm install` removes `--no-save` packages.

### 3. Write the test

```bash
mkdir -p repos/<repo>/tgtg-tests
```

Create `repos/<repo>/tgtg-tests/<function>.test.js`.

- The folder sits inside the repo, because tests load the code with relative paths.
- **If the function isn't exported**, test it through the public function that reaches it (`ER = 1` means reachable, not exported).
- Run it once with the repo's test runner and check that it passes before running Stryker (commands in each repo's block).

### 4. Write the scoped Stryker config

Create `repos/<repo>/stryker.<function>.config.json`, using the template for the repo's test runner (below) plus any changes listed in the repo's notes. The `mutate` line range comes from the function's `uid` in `data/tgtg_sample.csv`:

```
lib/plugins/pre/pause.js:13:0-48:1:pauseStream
                         └─ start line 13, end line 48  →  "lib/plugins/pre/pause.js:13-48"
```

### 5. Run and time it

From `repos/<repo>`:

```bash
time ./node_modules/.bin/stryker run stryker.<function>.config.json
```

Check the output for:
- `Found 1 of … file(s) to be mutated`: only the target file was mutated
- `Ran N tests`: N is the number of tests in **our** file only
- **Timeouts:** a few are normal (e.g. infinite-loop mutants). If most mutants time out and few or none are killed, the run is **invalid**: lower `concurrency`, close or stop the IDE indexing, and re-run.

zsh's `time` prints `… <seconds> total` (bash prints `real`). Use the number before `total`.

### 6. Save the files and record the result

From `TGTG/`:

```bash
mkdir -p pilot/<repo>
cp repos/<repo>/tgtg-tests/<function>.test.js repos/<repo>/stryker.<function>.config.json pilot/<repo>/
cp repos/<repo>/reports/tgtg/<function>.json pilot/<repo>/

python3 pilot/summarize_report.py pilot/<repo>/<function>.json \
  --repo <repo> --function <function> --group low --runtime 4.32
```

Replace `4.32` with the time from step 5. Type the number itself, not `<seconds>`, because zsh treats `<` as a redirect. Also copy `vitest.tgtg.config.mjs` and any `fixtures/` the test uses. Then update the repo's **Status** above and its **Notes** below.

---

## Stryker config templates

Every template includes `"disableTypeChecks": false`. Without it, Stryker tries to parse every HTML, Vue and TS fixture in the repo and prints pages of harmless warnings.

### Mocha (node-restify, parcel)

```json
{
  "testRunner": "mocha",
  "mutate": ["<file>:<start>-<end>"],
  "mochaOptions": { "spec": ["tgtg-tests/<function>.test.js"] },
  "disableTypeChecks": false,
  "coverageAnalysis": "perTest",
  "reporters": ["clear-text", "json"],
  "jsonReporter": { "fileName": "reports/tgtg/<function>.json" },
  "tempDirName": ".stryker-tmp"
}
```

`mochaOptions.spec` runs only our test file. If the repo has a `.mocharc.*`, add `"no-config": true` so its global setup and test globs aren't loaded.

### Jest (prettier, webpack)

```json
{
  "testRunner": "jest",
  "mutate": ["<file>:<start>-<end>"],
  "jest": {
    "configFile": "jest.config.js",
    "config": { "testMatch": ["<rootDir>/tgtg-tests/<function>.test.js"] }
  },
  "disableTypeChecks": false,
  "coverageAnalysis": "perTest",
  "reporters": ["clear-text", "json"],
  "jsonReporter": { "fileName": "reports/tgtg/<function>.json" },
  "tempDirName": ".stryker-tmp"
}
```

`jest.config.testMatch` overrides the project's test pattern so only our file runs. Stryker automatically wraps the project's own `testEnvironment` with its coverage mixin, so custom environments work as-is, as long as the project uses Jest's standard runner (prettier doesn't; see its notes).

### Vitest (svelte, preact)

Vitest is limited through a small separate config. Create `vitest.tgtg.config.mjs` in the repo root:

```js
// Minimal Vitest config for the pilot: runs only the TGTG test files, in Node.
export default {
  test: {
    include: ["tgtg-tests/**/*.test.js"],
    environment: "node",
  },
};
```

Then the Stryker config:

```json
{
  "testRunner": "vitest",
  "mutate": ["<file>:<start>-<end>"],
  "vitest": { "configFile": "vitest.tgtg.config.mjs" },
  "disableTypeChecks": false,
  "coverageAnalysis": "perTest",
  "reporters": ["clear-text", "json"],
  "jsonReporter": { "fileName": "reports/tgtg/<function>.json" },
  "tempDirName": ".stryker-tmp"
}
```

With **pnpm** (svelte), also add `"plugins": ["@stryker-mutator/vitest-runner"]`, because pnpm's isolated `node_modules` stops Stryker finding its plugins automatically.

---

## Per-repo setup

Each block lists the install and test commands that **actually worked** on Node 26.8.2, a short summary table, and notes on what happened.

### 1. node-restify (Mocha)

From `repos/node-restify`:

```bash
npm install
npm install -D @stryker-mutator/core@8 @stryker-mutator/mocha-runner@8
./node_modules/.bin/mocha tgtg-tests/pauseStream.test.js
```

| | |
|---|---|
| Function | `pauseStream`, `lib/plugins/pre/pause.js:13-48` |
| Weakest dimensions | Encapsulation (hidden state); Event-driven complexity |
| Test approach | `pauseStream` is private, so the test calls the exported `pause()` handler, `pause()(stream, {}, next)`, with a `PassThrough` stream, then emits `data`/`end` events and calls `resume()` |

**Notes**
- **Pass.** 21 mutants (16 killed, 4 survived, 1 no coverage); 3 tests ran; score 76.19%; 1.98 s.
- Stryker was first installed with `--no-save`, and a later `npm install` removed it, so it had to be reinstalled. Use `-D` instead.
- The survivors are missing assertions in the hand-written test (e.g. calling `resume()` twice, `end` not firing when the stream never ended), not setup problems.
- zsh's `time` prints `total` instead of `real`.

### 2. prettier (Jest)

From `repos/prettier`. Node 26 has no `corepack`, so we run the yarn copy that ships with the repo:

```bash
node .yarn/releases/yarn-4.12.0.cjs install
node .yarn/releases/yarn-4.12.0.cjs add -D @stryker-mutator/core@8 @stryker-mutator/jest-runner@8
./node_modules/.bin/jest --testMatch '<rootDir>/tgtg-tests/**/*.test.js'
```

| | |
|---|---|
| Function | `clearCache`, `src/main/plugins/load-plugin.js:57-59` |
| Weakest dimensions | Observability; Side effects |
| Test approach | `clearCache` empties a module-level cache, so it's observed through `loadPlugin()`: a cached load returns the same promise, while a load after `clearCache()` returns a new one. Loads a small fixture plugin (`tgtg-tests/fixtures/dummy-plugin.js`) |

**Notes**
- **Pass.** 1 mutant (body of `clearCache`), killed; 2 tests ran; score 100%; 4.32 s.
- `jest --version` prints 30.1.3, but the installed Jest is 30.2.0 (an out-of-date version string inside `@jest/core`'s build).
- **The plain Jest template fails.** prettier uses `jest-light-runner`, which skips Jest's test environments, so Stryker gets no coverage. Fixed in the Stryker config's `jest.config` block with:
  - `"runner": "jest-runner"` and `"testEnvironment": "@stryker-mutator/jest-runner/jest-env/node"`
  - `"setupFiles": []` and `"snapshotSerializers": []` (prettier's are ES modules, which Jest's standard runner can't `require()`; our test doesn't need them)
  - plus `"testRunnerNodeArgs": ["--experimental-vm-modules"]` at the top level, because prettier's source is ESM
- Only 1 mutant, so the score can only be 0% or 100%.
- Pasting terminal output containing `>` back into zsh emptied `node_modules/jest-cli/bin/jest.js` (Jest then exited silently). Fixed by deleting `node_modules/jest-cli` and re-running the install.

### 3. parcel (Mocha)

From `repos/parcel`:

```bash
node .yarn/releases/yarn-4.9.1.cjs install
node .yarn/releases/yarn-4.9.1.cjs add -D @stryker-mutator/core@8 @stryker-mutator/mocha-runner@8
node -r @parcel/babel-register -e "const Mocha = require('mocha'); const m = new Mocha(); m.addFile('tgtg-tests/findAncestorFile.test.js'); m.run(f => { process.exitCode = f ? 1 : 0; });"
```

| | |
|---|---|
| Function | `findAncestorFile`, `packages/core/fs/src/find.js:34-66` |
| Weakest dimensions | Side effects; Branching complexity |
| Test approach | `findAncestorFile` takes `fs` as a parameter and only calls `fs.statSync(...).isFile()`, so the test passes a small fake `fs` built from a list of paths instead of creating temporary folders. One test per branch (found here, found in a parent, name order, same-named directory, stop at `root`, stop at the filesystem root, `node_modules`) |

**Notes**
- **Pass.** 22 mutants (20 killed, 2 timeout); 7 tests ran; score 100%; 4.16 s.
- Node 26 has no `corepack`; used the bundled yarn (`.yarn/releases/yarn-4.9.1.cjs`).
- **Mocha 8's CLI fails on Node 26** (yargs 16.2.0 ships an extensionless CommonJS file in a `"type": "module"` package, which Node 26 loads as ESM). The test was checked through Mocha's programmatic API instead (command above). Stryker uses the API, so it's unaffected. Parcel's own CI uses Node 20.
- Stryker config adds `"no-config": true` (skips `.mocharc.json` and its `mochaSetup.js`) and `"require": ["@parcel/babel-register"]` (compiles Flow types and `import`) to `mochaOptions`. Stryker parsed the Flow syntax with no problems.
- The 2 timeouts are infinite-loop mutants (the loop's exit condition is broken), which Stryker counts as detected.

### 4. svelte (Vitest)

From `repos/svelte`. pnpm isn't installed and svelte doesn't ship it, so the pinned version runs through npx (nothing is installed globally):

```bash
npx pnpm@10.4.0 install
npx pnpm@10.4.0 add -D -w @stryker-mutator/core@8 @stryker-mutator/vitest-runner@8
./node_modules/.bin/vitest run --config vitest.tgtg.config.mjs
```

| | |
|---|---|
| Function | `await_block`, `packages/svelte/src/internal/server/index.js:412-423` |
| Weakest dimensions | Async complexity; Observability |
| Test approach | `await_block` is exported as `await`, so the test imports the module as `$` and calls `$.await`. The renderer is a fake that records what `push()` receives. Covers promise and plain-value inputs, with and without callbacks, and checks a rejection handler is attached |

**Notes**
- **Pass.** 12 mutants, all killed; 5 tests ran; score 100%; 4.46 s.
- npm warns about `playwright_skip_browser_download` in svelte's `.npmrc`. That's harmless: it's a pnpm setting.
- **pnpm's isolated `node_modules` stops Stryker finding its plugins.** The first run failed with `Unknown stryker config option "vitest"` and `no TestRunner plugins were loaded`. Fixed with `"plugins": ["@stryker-mutator/vitest-runner"]` in the Stryker config.
- The minimal Vitest config was enough; the root config's `svelte` import alias wasn't needed.
- Although the weakest dimension is Async complexity, the test doesn't need to wait: `await_block` only checks whether the input *is* a promise.

### 5. webpack (Jest)

From `repos/webpack`. yarn 1 isn't installed and webpack doesn't ship it, so it runs through npx:

```bash
npx yarn@1.22.22 install --frozen-lockfile
npx yarn@1.22.22 add -D @stryker-mutator/core@8 @stryker-mutator/jest-runner@8
node node_modules/jest-cli/bin/jest.js --testMatch '<rootDir>/tgtg-tests/**/*.test.js'
```

| | |
|---|---|
| Function | `webpack`, `lib/webpack.js:155-225` |
| Weakest dimensions | Branching complexity; Side effects |
| Test approach | Checks that `webpack()` returns a `Compiler` or `MultiCompiler` and rejects invalid options, with and without a callback. `Compiler`/`MultiCompiler` `run`, `close` and `watch` are mocked with `jest.spyOn`, so no real build ever happens |

**Notes**
- **Pass.** 45 mutants (35 killed, 8 survived, 2 no coverage); 11 tests ran; score 77.78%; 26.0 s with `"concurrency": 2`.
- No test-environment override needed: Stryker automatically adds its mixin to webpack's custom `test/patch-node-env.js` (which patches `localStorage` for Node 25+). A `<rootDir>/…` path in `testEnvironment` does **not** work with Stryker: it's resolved literally.
- **The first run was invalid:** 43 of 45 mutants timed out and 0 were killed, giving a fake 95.56%. The causes were about 3.3–4.4 s of Jest overhead per run, 7 parallel workers, and WebStorm indexing Stryker's ~9,500-file sandbox at about 490% CPU. Fixed with `"concurrency": 2` in the config and by excluding `.stryker-tmp` from WebStorm.
- Survivors: an equivalent mutant (`let watch = false`, which is always overwritten), the deprecation warning for `watch` without a callback (not observed; Node shows each deprecation only once per process, so testing it would be unreliable), and the precompiled-schema pre-check (its mutants only add an extra validation pass).

### 6. preact (Vitest)

From `repos/preact`:

```bash
npm ci --ignore-scripts
npm install -D --ignore-scripts @stryker-mutator/core@8 @stryker-mutator/vitest-runner@8
./node_modules/.bin/vitest run --config vitest.tgtg.config.mjs
```

| | |
|---|---|
| Function | `enqueueRender`, `src/component.js:207-218` |
| Weakest dimensions | Observability; Encapsulation (hidden state) |
| Test approach | `options.debounceRendering` is replaced with a spy, which captures the scheduled flush without running it. Fake components have `_parentDom = null`, so a flush never renders, and a getter counts how often each component is flushed. Covers dirty-marking, de-duplication, one flush per batch, rescheduling after a flush or a debounce change, and the `queueMicrotask` fallback |

**Notes**
- **Pass.** 20 mutants (19 killed, 1 survived); 6 tests ran; score 95%; 2.58 s.
- `package.json` pins Node 20.19.1; npm warns `EBADENGINE` on Node 26, but it's only a warning.
- **`npm ci` hangs** in preact's `prepare` script (`playwright install chromium`) on Node 26. Used `--ignore-scripts`; the browser, husky and the `dist/` build aren't needed. (Before hanging, Playwright removed an older Chromium from `~/Library/Caches/ms-playwright`.)
- Stryker 8.7.1 works with Vitest 3.2.4. No DOM needed: the minimal config with `environment: "node"` was enough.
- `enqueueRender` keeps its queue, counter and `prevDebounce` in module state, so the test drains every scheduled flush and calls `resetRenderCount()` after each test.
- The survivor (`rerenderCount++ → rerenderCount--`) is an equivalent mutant: the counter only matters while it's zero, and both versions leave zero on the first call.

---

## Overall findings

*Final: all 6 pilots passed (8 Nov 2026).*

| Repo | Runner | Mutants | Score | Runtime | Config changes from template |
|---|---|---|---|---|---|
| node-restify | Mocha 7 | 21 | 76.19% | 2.0 s | None |
| prettier | Jest 30 | 1 | 100% | 4.3 s | Runner, environment, setup files, serializers, `--experimental-vm-modules` |
| parcel | Mocha 8 | 22 | 100% | 4.2 s | `no-config`, `require` babel-register |
| svelte | Vitest 2 | 12 | 100% | 4.5 s | `plugins` (pnpm) |
| webpack | Jest 30 | 45 | 77.78% | 26.0 s | `concurrency: 2` |
| preact | Vitest 3 | 20 | 95% | 2.6 s | None |

- **Scoped mutation:** works in all six. Stryker reported `Found 1 of N file(s)` every time (N from 317 in preact to 9,502 in webpack), and every mutant fell inside the target function's line range.
- **Only our test file runs:** confirmed for Mocha (node-restify, parcel), Jest (prettier, webpack) and Vitest (svelte, preact). The Stryker test count always matched the number of tests in our file.
- **Run time:** 2–5 s per run, except webpack at about 26 s (about 3–4 s of Jest overhead per run at concurrency 2). Rough budget for the main experiment: 96 functions × 3 conditions × 3 generations = 864 runs. That's about 144 webpack runs × 26 s ≈ 1 h, plus 720 other runs × ~4 s ≈ 50 min, so **≈ 2 h of Stryker time**. Larger functions and more tests will push this up.
- **Node 26 issues:** our machines run Node 26.8.2, newer than every repo's CI (mostly Node 20). Three tools broke because of it: `corepack` is missing, Mocha 8's CLI fails, and Playwright's install hangs. None of these affect Stryker itself.
- **Setup problems and how they were solved:**
  - **No corepack in Node 25+.** prettier and parcel ship their own yarn (`.yarn/releases/yarn-*.cjs`), run with `node`. svelte (pnpm) and webpack (yarn 1) don't, so their pinned versions run through `npx`.
  - **`npm install` removes packages added with `--no-save`** (node-restify). Install Stryker with `-D`.
  - **`npx stryker` without a local Stryker** offers to install an unrelated old package called `stryker@1.0.1`. Always use `./node_modules/.bin/stryker`.
  - **prettier's `jest-light-runner` is incompatible with Stryker's coverage.** Switched back to Jest's standard runner in the Stryker config.
  - **Mocha 8's CLI breaks on Node 26** (parcel). Stryker uses Mocha's API, so it's unaffected.
  - **pnpm hides plugins from Stryker** (svelte). Listing the runner under `"plugins"` fixes it.
  - **Install scripts can hang on Node 26** (preact's Playwright download). `--ignore-scripts` skips them; nothing the pilot needs depends on them.
  - **Type-check preprocessing warnings** on fixture files (prettier, parcel). These are noise; `"disableTypeChecks": false` silences them.
  - **Shell mistakes:** pasting output containing `>` overwrote a file (prettier), and typing `<seconds>` literally caused a zsh parse error. Copy only commands, and type real values.

### What this means for the main experiment
- **Each repo needs its own Stryker config.** The templates above are a starting point, not a drop-in config. The six pilot configs in `pilot/<repo>/` are the configs to reuse.
- **Generated tests must match each repo's setup:** CommonJS `require` (node-restify, webpack), ESM `import` with Jest globals (prettier), Flow and `import` compiled by babel-register (parcel), ESM with explicit `vitest` imports (svelte, preact). The prompt's project context should state this per repo.
- **Hidden module state needs resetting between tests** (preact's render queue, prettier's plugin cache). Generated tests that don't reset it may pass alone but fail or behave differently together, which is exactly the Encapsulation barrier the guided hints describe.
- **Timeouts can silently inflate scores** (webpack). Every run's timeout count must be checked, and a high timeout rate means the run is invalid. Exclude `.stryker-tmp` and `repos/` from IDE indexing, run Stryker from a separate terminal, and keep `concurrency` low for slow repos.
- **Equivalent mutants cap the maximum score** below 100% for some functions (webpack, preact). This affects every condition equally, so the paired comparisons are unaffected, but it should be mentioned when reporting absolute scores.
- **Decision (6 Nov 2026): functions with few mutants stay in the sample.** Short functions (e.g. `clearCache`, 1 mutant) can only score 0% or 100%. Every score is reported with its mutant count, and as a secondary robustness check the paired test is repeated with each function weighted by its mutant count. The sample is not re-drawn.
- **Decision (6 Nov 2026): `runtime_s` stays at one decimal place** for the pilot. Revisit if run time ends up reported in the paper.