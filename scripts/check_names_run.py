"""Step 2 check for the round 2 analyzer patch (DECISIONS.md #17).

Compares the patched analyzer's raw C and O scores with the paper's released
outputs (TS/outputs/outputs_v4). The patch only adds names, so every function
both runs share should have exactly the same C_score and O_score. Writes nothing.

Usage (from TGTG/):
  python3 scripts/check_names_run.py ../TS/output/names_v1
"""
import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAPER = ROOT.parent / "TS" / "outputs" / "outputs_v4"
SAMPLE = ROOT / "data" / "tgtg_sample_co.csv"
REPOS = ["prettier", "parcel", "svelte", "webpack", "node-restify", "preact"]


def load(path):
    # One row per function, keyed by uid (file:start-end:name), which is the same across runs
    with open(path, newline="") as f:
        return {row["uid"]: row for row in csv.DictReader(f)}


def scores(row):
    return row["C_score"], row["O_score"]


def main():
    new_root = Path(sys.argv[1])
    runs = {repo: (load(PAPER / repo / "functions.csv"), load(new_root / repo / "functions.csv"))
            for repo in REPOS}
    all_ok = True

    # Every function both runs found: the patch must not move a single score
    print(f"{'repo':<13} {'paper':>7} {'ours':>7} {'shared':>7} {'C diff':>7} {'O diff':>7}")
    for repo, (paper, ours) in runs.items():
        shared = paper.keys() & ours.keys()
        c_diff = [u for u in shared if paper[u]["C_score"] != ours[u]["C_score"]]
        o_diff = [u for u in shared if paper[u]["O_score"] != ours[u]["O_score"]]
        all_ok &= not c_diff and not o_diff
        print(f"{repo:<13} {len(paper):>7} {len(ours):>7} {len(shared):>7} {len(c_diff):>7} {len(o_diff):>7}")
        for u in (c_diff + o_diff)[:5]:
            print(f"    e.g. {u}")

    # The 72 sampled functions are what the hints get built from, so all of them have to be there and match
    missing, changed = [], []
    for row in csv.DictReader(open(SAMPLE, newline="")):
        paper, ours = runs[row["project"]]
        uid = row["uid"]
        if uid not in ours:
            missing.append(uid)
        elif scores(ours[uid]) != scores(paper[uid]):
            changed.append(uid)
    all_ok &= not missing and not changed
    print(f"\nsampled functions: {72 - len(missing)}/72 found, {len(changed)} with changed scores")
    for u in missing + changed:
        print(f"    {u}")

    print("\nOK: scores unchanged" if all_ok else "\nPROBLEM: see above, don't build hints yet")


if __name__ == "__main__":
    main()