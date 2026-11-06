# Setting Up

This file tracks the process so we can ensure all teammates are on the same page.

## Folder layout

The reference repository (Mirzaei & Alimadadi's JSTestabilityStudy) is cloned **next to** this repo and named `TS`:

```
CMPT479/
├── TS/      ← reference repository (the paper's analyzer + released CTS data)
└── TGTG/    ← this repo
    ├── repos/     ← the 8 project repos (local only, in .gitignore)
    ├── scripts/
    └── data/
```

All commands below are run from inside `TGTG/` unless stated otherwise.

---

## 1. Clone the 8 project repos

```bash
mkdir repos
cd repos

git clone --filter=blob:none https://github.com/prettier/prettier
git clone --filter=blob:none https://github.com/parcel-bundler/parcel
git clone --filter=blob:none https://github.com/sveltejs/svelte
git clone --filter=blob:none https://github.com/babel/babel
git clone --filter=blob:none https://github.com/webpack/webpack
git clone --filter=blob:none https://github.com/restify/node-restify
git clone --filter=blob:none https://github.com/preactjs/preact
git clone --filter=blob:none https://github.com/eslint/eslint

cd ..
```

`--filter=blob:none` makes a partial clone: file contents are only downloaded when they are checked out, which makes cloning much faster.

`repos/` is in `.gitignore`, so these repos stay local and are not pushed with ours.

---

## 2. Check out the analyzed commit for each repo

The released data doesn't include the exact commits that were analyzed. Every `project.json` in `TS/outputs/outputs_v4/` has an analysis timestamp of **3 March 2026, ~00:47 UTC**, so for each repo we use **the last commit before that time**.

To confirm it's the right version, `scripts/verify_commit.py` checks that every named function in the paper's `functions.csv` appears at the same file and line in the checked-out repo. A match rate above ~98% means the version is correct.

> I'll email the professor to ask whether she can share the actual commit list, so we can confirm we're using the right ones.

For each repo, the three commands:
1. print the commit hash,
2. check out that commit (a "detached HEAD" warning is expected),
3. verify it against the paper's data.

### prettier
```bash
git -C repos/prettier rev-list -1 --before="2026-03-03T00:47:00Z" HEAD
git -C repos/prettier checkout $(git -C repos/prettier rev-list -1 --before="2026-03-03T00:47:00Z" HEAD)
python3 scripts/verify_commit.py ../TS/outputs/outputs_v4/prettier/functions.csv repos/prettier
```

### parcel
```bash
git -C repos/parcel rev-list -1 --before="2026-03-03T00:47:00Z" HEAD
git -C repos/parcel checkout $(git -C repos/parcel rev-list -1 --before="2026-03-03T00:47:00Z" HEAD)
python3 scripts/verify_commit.py ../TS/outputs/outputs_v4/parcel/functions.csv repos/parcel
```

### svelte
```bash
git -C repos/svelte rev-list -1 --before="2026-03-03T00:47:00Z" HEAD
git -C repos/svelte checkout $(git -C repos/svelte rev-list -1 --before="2026-03-03T00:47:00Z" HEAD)
python3 scripts/verify_commit.py ../TS/outputs/outputs_v4/svelte/functions.csv repos/svelte
```

### babel
```bash
git -C repos/babel rev-list -1 --before="2026-03-03T00:47:00Z" HEAD
git -C repos/babel checkout $(git -C repos/babel rev-list -1 --before="2026-03-03T00:47:00Z" HEAD)
python3 scripts/verify_commit.py ../TS/outputs/outputs_v4/babel/functions.csv repos/babel
```

### webpack
```bash
git -C repos/webpack rev-list -1 --before="2026-03-03T00:47:00Z" HEAD
git -C repos/webpack checkout $(git -C repos/webpack rev-list -1 --before="2026-03-03T00:47:00Z" HEAD)
python3 scripts/verify_commit.py ../TS/outputs/outputs_v4/webpack/functions.csv repos/webpack
```

### node-restify
```bash
git -C repos/node-restify rev-list -1 --before="2026-03-03T00:47:00Z" HEAD
git -C repos/node-restify checkout $(git -C repos/node-restify rev-list -1 --before="2026-03-03T00:47:00Z" HEAD)
python3 scripts/verify_commit.py ../TS/outputs/outputs_v4/node-restify/functions.csv repos/node-restify
```

### preact
```bash
git -C repos/preact rev-list -1 --before="2026-03-03T00:47:00Z" HEAD
git -C repos/preact checkout $(git -C repos/preact rev-list -1 --before="2026-03-03T00:47:00Z" HEAD)
python3 scripts/verify_commit.py ../TS/outputs/outputs_v4/preact/functions.csv repos/preact
```

### eslint
```bash
git -C repos/eslint rev-list -1 --before="2026-03-03T00:47:00Z" HEAD
git -C repos/eslint checkout $(git -C repos/eslint rev-list -1 --before="2026-03-03T00:47:00Z" HEAD)
python3 scripts/verify_commit.py ../TS/outputs/outputs_v4/eslint/functions.csv repos/eslint
```

---

## 3. Commit results (all functions)

| Repo | Commit | Functions matched | Sampled functions | Status |
|---|---|---|---|---|
| prettier | `87bf85024ec75b6f30de8054ca2de68ed0c8fce1` | 1793/1795 (99.9%) | 12/12 | Pass |
| parcel | `a7cad942292717a7c54203e8e8d40f9210604fcb` | 2647/2688 (98.5%) | 12/12 | Pass |
| svelte | `2f12b6070107c1457a2f0b9d7ac652aee9e2394c` | 2242/2243 (100.0%) | 12/12 | Pass |
| babel | `de54b9b2afa28fd85b2504226d13971595f4efeb` | 5195/5195 (100.0%) | 12/12 | Pass |
| webpack | `eafe0605b018dd4e19a46d45fb5d72442772aff1` | 4969/4981 (99.8%) | 12/12 | Pass |
| node-restify | `009f40b31612940edd196319178c574e49c85bb8` | 345/345 (100.0%) | 12/12 | Pass |
| preact | `4885f1d0aab2ecc1be7d5842bb128a5c005602d3` | 358/359 (99.7%) | 12/12 | Pass |
| eslint | `23b2759dd5cd70976ab2e8f4a1cf86ffe4b9f65d` | 3185/3186 (100.0%) | 12/12 | Pass |

Status: **Pass** = above 98% · **Acceptable** = 90–98% (usable, note it) · **Fail** = below 90% (try an earlier date and re-verify)

---

## 4. Verify the sampled functions

The repo-wide match rates aren't all 100%, because a few functions moved by a line or two between commits. What matters most is that the **96 functions in our sample** (`data/tgtg_sample.csv`) are exactly where the paper's data says. `tgtg_sample.csv` has the same `file`, `line` and `function` columns as the paper's CSVs, so the same script works on it, one repo at a time:

```bash
for p in prettier parcel svelte babel webpack node-restify preact eslint; do
  printf "%-13s " $p
  (head -1 data/tgtg_sample.csv; grep "^$p," data/tgtg_sample.csv) > /tmp/s.csv
  python3 scripts/verify_commit.py /tmp/s.csv repos/$p
done
```

Output:

```
prettier      12/12 functions found (100.0%)
parcel        12/12 functions found (100.0%)
svelte        12/12 functions found (100.0%)
babel         12/12 functions found (100.0%)
webpack       12/12 functions found (100.0%)
node-restify  12/12 functions found (100.0%)
preact        12/12 functions found (100.0%)
eslint        12/12 functions found (100.0%)
```

## Findings

- **All 8 reconstructed commits are correct.** Every repo matches above 98% of the paper's functions. The lowest is parcel at 98.5%, and the small gaps are functions that shifted by a line or two.
- **All 96 sampled functions match exactly (96/96).** The sample and the commits are consistent with the original analysis, so no functions need to be swapped.
- **Method:** last commit before the 3 March 2026 analysis timestamp, verified by file:line matching against `functions.csv`.


### StrykerJS Pilot

The StrykerJS pilot runs, results and process are tracked separately in the [pilot](pilot/README.md)