# StrykerJS Pilot

This folder tracks the pilot runs that check the evaluation step works in every repository before the main experiment.

**Goal:** for each of the 6 repositories (reduced from 8; see *Sample v2* under Findings in `SETUP.md`), confirm that StrykerJS can:
1. mutate **only one sampled function** (its line range), and
2. run **only one test file** (ours, not the project's own tests),

and record how long a run takes.

The pilot uses **one low-CTS function per repository** with a **hand-written** test. Low-CTS functions are used because they are the hardest case for setup (private functions, async code, events). LLM-generated tests come after all 6 pilots pass.

Repo setup and commit verification are in [SETUP.md](../SETUP.md). The test files, configs and reports are saved here because `repos/` is not tracked by git.

---

## Tracking

### Status

| # | Repo | Test runner | Package manager | Pilot function | Lines | Exported? | Status      |
|---|---|---|---|---|---|---|-------------|
| 1 | node-restify | Mocha 7 | npm | `pauseStream` | 13–48 | No (via `pause()`) | Pass        |
| 2 | prettier | Jest 30 | yarn 4 | `clearCache` | 57–59 | Yes | Pass        |
| 3 | parcel | Mocha 8 | yarn 4 | `findAncestorFile` | 34–66 | Yes | Pass        |
| 4 | svelte | Vitest 2 | pnpm 10 | `await_block` | 412–423 | Yes | Pass        |
| 5 | webpack | Jest 30 | yarn 1 | `webpack` | 155–225 | Yes | Pass        |
| 6 | preact | Vitest 3 | npm | `enqueueRender` | 207–218 | Yes | Not started |

**Status values:** Not started · In progress · Pass · Fail (write the reason in the repo's notes below).
**Pass** means Stryker mutated only the target function, ran only our test file, and produced a mutation score.

The pilot functions are all low-CTS rows from `data/tgtg_sample.csv`. Start with node-restify (simplest setup), then work down the list.

### Results

Numbers are recorded in `pilot/results.csv`, one row per run, by `summarize_report.py` (see step 6). Columns:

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
├── results.csv                  ← one row per pilot run (created on the first run)
└── <repo>/
    ├── <function>.test.js       ← hand-written test
    ├── stryker.<function>.config.json
    └── <function>.json          ← Stryker mutation report
```

---

## Process (same for every repo)

All commands start from `TGTG/`. Replace `<repo>`, `<function>`, `<file>`, `<start>` and `<end>` with the values from the status table.

### 1. Confirm the repo is on its verified commit

```bash
git -C repos/<repo> log -1 --format=%H
```

The hash should match the commit table in `SETUP.md`.

### 2. Install dependencies and StrykerJS

See the repo's block below for the exact commands. Each repo uses its own package manager and Stryker test-runner plugin. Installing Stryker changes that repo's `package.json`, which is fine because `repos/` is local only.

### 3. Write the test

```bash
mkdir -p repos/<repo>/tgtg-tests
```

Create `repos/<repo>/tgtg-tests/<function>.test.js`.

- The folder sits inside the repo, because tests load the code with relative paths.
- **If the function isn't exported**, test it through the public function that reaches it (`ER = 1` means reachable, not exported).
- Run it once with the repo's test runner and check that it passes before running Stryker (commands in each repo's block).

### 4. Write the scoped Stryker config

Create `repos/<repo>/stryker.<function>.config.json`, using the template for the repo's test runner (below). The `mutate` line range comes from the function's `uid` in `data/tgtg_sample.csv`:

```
lib/plugins/pre/pause.js:13:0-48:1:pauseStream
                         └─ start line 13, end line 48  →  "lib/plugins/pre/pause.js:13-48"
```

### 5. Run and time it

```bash
cd repos/<repo>
time npx stryker run stryker.<function>.config.json
cd ../..
```

Check the output for:
- `Found 1 of … file(s) to be mutated`, meaning only the target file was mutated
- `Ran N tests`, where N is the number of tests in **our** file only

### 6. Save the files and record the result

```bash
mkdir -p pilot/<repo>
cp repos/<repo>/tgtg-tests/<function>.test.js repos/<repo>/stryker.<function>.config.json pilot/<repo>/
cp repos/<repo>/reports/tgtg/<function>.json pilot/<repo>/

python3 pilot/summarize_report.py pilot/<repo>/<function>.json \
  --repo <repo> --function <function> --group low --runtime <seconds>
```

`<seconds>` is the `real` time printed by `time` in step 5. Then update the repo's **Status** in the table above and fill in its notes below.

---

## Stryker config templates

### Mocha (node-restify, parcel)

```json
{
  "testRunner": "mocha",
  "mutate": ["<file>:<start>-<end>"],
  "mochaOptions": { "spec": ["tgtg-tests/<function>.test.js"] },
  "coverageAnalysis": "perTest",
  "reporters": ["clear-text", "json"],
  "jsonReporter": { "fileName": "reports/tgtg/<function>.json" },
  "tempDirName": ".stryker-tmp"
}
```

`mochaOptions.spec` runs only our test file.

### Jest (prettier, webpack)

```json
{
  "testRunner": "jest",
  "mutate": ["<file>:<start>-<end>"],
  "jest": {
    "configFile": "jest.config.js",
    "config": { "testMatch": ["<rootDir>/tgtg-tests/<function>.test.js"] }
  },
  "coverageAnalysis": "perTest",
  "reporters": ["clear-text", "json"],
  "jsonReporter": { "fileName": "reports/tgtg/<function>.json" },
  "tempDirName": ".stryker-tmp"
}
```

`jest.config.testMatch` overrides the project's test pattern so only our file runs.

### Vitest (svelte, preact)

Vitest is limited through a small separate config. Create `vitest.tgtg.config.mjs` in the repo root:

```js
// Minimal Vitest config for the pilot: runs only the TGTG test files.
export default {
  test: {
    include: ["tgtg-tests/**/*.test.js"],
  },
};
```

Then the Stryker config:

```json
{
  "testRunner": "vitest",
  "mutate": ["<file>:<start>-<end>"],
  "vitest": { "configFile": "vitest.tgtg.config.mjs" },
  "coverageAnalysis": "perTest",
  "reporters": ["clear-text", "json"],
  "jsonReporter": { "fileName": "reports/tgtg/<function>.json" },
  "tempDirName": ".stryker-tmp"
}
```

---

## Per-repo setup

Each block lists the install commands, how to check the test passes, and things to watch for. **Things to watch for** are expected risks, not confirmed problems. Write what actually happens in **Notes**.

### 1. node-restify (Mocha)

```bash
cd repos/node-restify
npm install
npm install --no-save @stryker-mutator/core@8 @stryker-mutator/mocha-runner@8
npx mocha tgtg-tests/pauseStream.test.js
cd ../..
```

| | |
|---|---|
| Function | `pauseStream`, `lib/plugins/pre/pause.js:13-48` |
| Weakest dimensions | Encapsulation (hidden state); Event-driven complexity |
| Things to watch for | `pauseStream` is private: the test must call the exported `pause()` handler, e.g. `pause()(stream, {}, next)`, using a `PassThrough` stream. |
| Notes | Pass. 21 mutants, all in pause.js; 3 tests ran; score 76.19%; 1.98 s. Stryker installed with --no-save was removed by a later npm install and had to be reinstalled. zsh's `time` prints "total" instead of "real".|

### 2. prettier (Jest)

```bash
cd repos/prettier
corepack enable
yarn install
yarn add -D @stryker-mutator/core@8 @stryker-mutator/jest-runner@8
yarn jest tgtg-tests/clearCache.test.js
cd ../..
```

| |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
|---|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Function | `clearCache`, `src/main/plugins/load-plugin.js:57-59`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Weakest dimensions | Observability; Side effects                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Things to watch for | prettier is ES modules (`"type": "module"`), so the test uses `import`, not `require`. Its Jest config may need extra flags for ESM. The function is only 3 lines, so expect very few mutants; that's fine for checking the setup. Needs Node 20+.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Notes | Jest reports 30.1.3 from --version, but the installed package is 30.2.0 (a stale version string in @jest/core's build).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| | Pass. 1 mutant (body of clearCache), killed; 2 tests ran; score 100%; 4.32 s. \- corepack is gone in Node 25+; used the repo's bundled yarn: `node .yarn/releases/yarn-4.12.0.cjs …`.  \-`jest --version` prints 30.1.3, but the installed Jest is 30.2.0 (stale version string in @jest/core).  \- The plain Jest template fails: prettier uses jest-light-runner, which skips Jest test environments, so Stryker gets no coverage. Fixed by overriding in the Stryker config: runner "jest-runner", testEnvironment "@stryker-mutator/jest-runner/jest-env/node", setupFiles [], snapshotSerializers [] (ESM serializers can't be require()d), testRunnerNodeArgs ["--experimental-vm-modules"], disableTypeChecks false (stops parse warnings on prettier's test fixtures).  \- Test needs a fixture plugin (tgtg-tests/fixtures/dummy-plugin.js).  \- Only 1 mutant, so the score can only be 0% or 100%. |

### 3. parcel (Mocha)

```bash
cd repos/parcel
corepack enable
yarn install
yarn add -D @stryker-mutator/core@8 @stryker-mutator/mocha-runner@8
npx mocha --require @parcel/babel-register tgtg-tests/findAncestorFile.test.js
cd ../..
```

| |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
|---|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Function | `findAncestorFile`, `packages/core/fs/src/find.js:34-66`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Weakest dimensions | Side effects; Branching complexity                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Things to watch for | parcel's source uses Flow types, so tests need `@parcel/babel-register`. Add `"require": ["@parcel/babel-register"]` to `mochaOptions` in the Stryker config. Check that Stryker can parse the Flow syntax. `yarn install` may try to build native (Rust) parts; if it fails, note the error. The function reads the file system, so the test should create a temporary folder structure.                                                                                                                                                                                                                                                                                                                                                                    |
| Notes | Mocha 8's CLI fails on Node 26 (yargs 16.2.0 extensionless file treated as ESM). Ran the test via Mocha's programmatic API instead; Stryker uses the API, not the CLI. Parcel's CI uses Node 20.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| | Pass. 22 mutants (20 killed, 2 timeout); 7 tests ran; score 100%; 4.16 s.  \- corepack missing on Node 26; used the bundled yarn: `node .yarn/releases/yarn-4.9.1.cjs …`.  \- Mocha 8's CLI fails on Node 26 (yargs 16.2.0's extensionless file is treated as ESM). Checked the test with Mocha's programmatic API instead; Stryker uses the API, so it is unaffected. Parcel's CI uses Node 20.  \- Stryker config adds mochaOptions "no-config": true (skips .mocharc.json and mochaSetup.js) and "require": ["@parcel/babel-register"] (Flow + import). Stryker parsed Flow fine.  \- findAncestorFile takes fs as a parameter, so the test uses a fake fs instead of temp folders.  \- The 2 timeouts are infinite-loop mutants; they count as detected. |

### 4. svelte (Vitest)

```bash
cd repos/svelte
corepack enable
pnpm install
pnpm add -D -w @stryker-mutator/core@8 @stryker-mutator/vitest-runner@8
npx vitest run --config vitest.tgtg.config.mjs
cd ../..
```

| |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
|---|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Function | `await_block`, `packages/svelte/src/internal/server/index.js:412-423`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Weakest dimensions | Async complexity; Observability                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Things to watch for | The source lives in `packages/svelte/`, and internal imports may rely on that package's import aliases. If imports fail from the repo root, try placing `tgtg-tests/` and the configs inside `packages/svelte/` and running from there.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Notes | Pass. 12 mutants, all killed; 5 tests ran; score 100%; 4.46 s.  \- pnpm isn't installed and svelte doesn't ship it; ran the pinned version through npx: `npx pnpm@10.4.0 …` (nothing installed globally).  \- npm warns about "playwright_skip_browser_download" in svelte's .npmrc; harmless (it's a pnpm setting).  \- pnpm's isolated node_modules stops Stryker finding its plugins; fixed with "plugins": ["@stryker-mutator/vitest-runner"] in the Stryker config.  \- The README's minimal Vitest config was enough; the root config's svelte alias wasn't needed.  \- await_block is exported as `await`, so the test imports the module as `$` and calls `$.await`. The renderer is a fake with a push() method. |

### 5. webpack (Jest)

```bash
cd repos/webpack
corepack enable
yarn install
yarn add -D @stryker-mutator/core@8 @stryker-mutator/jest-runner@8
yarn jest tgtg-tests/webpack.test.js
cd ../..
```

| |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
|---|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Function | `webpack`, `lib/webpack.js:155-225`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Weakest dimensions | Branching complexity; Side effects                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Things to watch for | This is webpack's main entry function. The test should check it creates a compiler (and rejects invalid options) **without** running a full build, to keep runs fast. webpack's own Jest setup uses extra Node flags (`--experimental-vm-modules`); if tests fail to start, check `package.json`'s `test:base` script.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Notes | Pass. 45 mutants (35 killed, 8 survived, 2 no coverage); 11 tests ran; score 77.78%; 26.0 s with concurrency 2.  \- yarn 1 isn't installed and webpack doesn't ship it; ran it through npx: `npx yarn@1.22.22 …`.  \- No environment override needed: Stryker automatically adds its mixin to webpack's custom test/patch-node-env.js. (A <rootDir> path in testEnvironment does not work with Stryker; it is resolved literally.)  \- First run gave 43/45 timeouts and 0 kills (fake 95.56%). Cause: about 3.3–4.4 s of Jest overhead per run, 7 workers, and WebStorm indexing Stryker's ~9,500-file sandbox at about 490% CPU. Fixed with "concurrency": 2 and by excluding .stryker-tmp from WebStorm.  \- Test mocks Compiler/MultiCompiler run, close and watch, so no real build happens.  \- Survivors: an equivalent mutant (`let watch = false`), the unobserved deprecation warning, and the precompiled schema pre-check. |

### 6. preact (Vitest)

```bash
cd repos/preact
npm install
npm install --no-save @stryker-mutator/core@8 @stryker-mutator/vitest-runner@8
npx vitest run --config vitest.tgtg.config.mjs
cd ../..
```

| | |
|---|---|
| Function | `enqueueRender`, `src/component.js:207-218` |
| Weakest dimensions | Observability; Encapsulation (hidden state) |
| Things to watch for | preact's own Vitest setup runs tests in a browser (Playwright). Our minimal config runs in Node instead. If the test needs a DOM, add `environment: "jsdom"` to `vitest.tgtg.config.mjs` and install `jsdom`. `enqueueRender` schedules a re-render, so the test needs to wait for it (async). |
| Notes | npm ci hangs in preact's prepare script (playwright install chromium) on Node 26; used `npm ci --ignore-scripts` — the browser, husky and the dist build aren't needed for the pilot.|
Pass. 20 mutants (19 killed, 1 survived); 6 tests ran; score 95%; ~2.6 s.
- package.json pins Node 20.19.1; npm warns EBADENGINE on Node 26, but it's only a warning.
- npm ci hangs in preact's prepare script (playwright install chromium) on Node 26; used `npm ci --ignore-scripts`. The browser, husky and the dist build aren't needed.
- Stryker installed with -D (not --no-save) so a later npm install can't remove it.
- Stryker 8.7.1 works with Vitest 3.2.4. Minimal Vitest config with environment "node"; no DOM needed.
- enqueueRender keeps its queue, counter and prevDebounce in module state, so the test drains every scheduled flush and calls resetRenderCount() after each test. Fake components have _parentDom = null, so flushes never render.
- The survivor (rerenderCount++ → rerenderCount--) is an equivalent mutant.
---

## Overall findings

*PARTIAL: 3 of 6 pilots done (node-restify, prettier, parcel). To be finished after svelte, webpack and preact.*

| Repo | Runner | Function | Mutants | Score | Runtime | Config changes from template |
|---|---|---|---|---|---|---|
| node-restify | Mocha 7 | `pauseStream` | 21 | 76.19% | 2.0 s | None |
| prettier | Jest 30 | `clearCache` | 1 | 100% | 4.3 s | Several (see below) |
| parcel | Mocha 8 | `findAncestorFile` | 22 | 100% | 4.2 s | `no-config`, `require` babel-register |

- **Scoped mutation:** works in all three. Stryker reported `Found 1 of N file(s)` every time (N up to 9,173 in prettier), and every mutant fell inside the target function's line range.
- **Only our test file runs:** confirmed for Mocha (node-restify, parcel) and Jest (prettier). The Stryker test count always matched the number of tests in our file. Vitest is not tested yet.
- **Typical run time:** 2–5 s per run. That gives a rough budget for the main experiment: 96 functions × 3 conditions × 3 generations = 864 Stryker runs ≈ 1–1.5 h total. Bigger functions and timeouts will push this up.
- **Setup problems and how they were solved:**
    - **Node 26 has no corepack.** The repos ship their own yarn (`.yarn/releases/yarn-*.cjs`), which we run directly with `node`.
    - **`npm install` removes packages added with `--no-save`.** This happened to Stryker in node-restify. Reinstall Stryker after any `npm install`, or add it with `-D`.
    - **prettier's Jest setup doesn't work with Stryker as-is.** `jest-light-runner` skips Jest's test environments, so Stryker gets no coverage. We overrode the runner, test environment, setup files and snapshot serializers in the Stryker config, and turned on `--experimental-vm-modules`.
    - **Mocha 8's CLI breaks on Node 26** (parcel, because of yargs 16). Stryker uses Mocha's library API rather than the CLI, so it's unaffected.
    - **Type-check preprocessing warnings** on fixture files (prettier, parcel). These are noise. `"disableTypeChecks": false` silences them.
    - **Shell mistake:** pasting terminal output containing `>` back into zsh emptied `jest-cli/bin/jest.js` in prettier. Copy only the commands themselves.

### What this means for the main experiment
- **Each repo needs its own Stryker config.** The README templates are a starting point, not a drop-in config.
- **Generated tests must match each repo's setup:** ESM `import` and globals for prettier, Flow compiled by babel-register for parcel, CommonJS `require` for node-restify. The prompt's project context should say this.
- **Tiny functions give coarse scores.** `clearCache` has 1 mutant, so its score can only be 0% or 100%. Results should report the mutant count next to every score.
- **Timeouts count as detected.** That's Stryker's rule, but infinite-loop mutants make runs slower.
- **Suggestion: functions with few mutants stay in the sample.** Every score is reported with its mutant count. As a secondary robustness check, the paired test is repeated with each function weighted by its mutant count. The sample is not re-drawn.
- **Decision: `runtime_s` stays at one decimal place** for the pilot. Revisit if run time ends up reported in the paper.
- **Timeouts can inflate scores silently** (webpack). 43/45 mutants timed out because of CPU contention (too many workers plus IDE indexing), which gave a fake 95.56%. Every run's timeout count must be checked; a high timeout rate means the run is invalid. Exclude `.stryker-tmp` and `repos/` from IDE indexing, and run Stryker from a separate terminal.