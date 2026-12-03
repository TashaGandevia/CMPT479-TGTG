"""Round 2: pick the 12 functions for the time-gap check (DECISIONS.md #17).

The time-gap check re-generates `plain` for 12 functions, to see whether the model
behaves the same weeks after round 1. Rule from #17:
  - the 4 deep-run functions (#16), which already have 100 plain runs each, plus
  - 8 more drawn with seed 479, so that every repo ends up with exactly 2 of the 12
    (at most 2 per repo across all 12, with 6 repos and 12 functions).

The draw goes repo by repo in alphabetical order, from that repo's sampled functions
in sample-file order, minus the deep-run ones. It only uses the seed, never any results.
Prints the list; writes nothing.

Usage (from TGTG/):
  python3 scripts/pick_timegap.py
"""
import random
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pipeline"))
from common import load_sample  # noqa: E402

SEED = 479
PER_REPO = 2
DEEP = ["node-restify-LL2", "preact-LH2", "webpack-HL3", "svelte-HH2"]   # DECISIONS.md #16


def main():
    rows = load_sample()
    by_id = {r["id"]: r for r in rows}
    missing = [d for d in DEEP if d not in by_id]
    if missing:
        sys.exit(f"deep-run IDs not in the sample: {missing}")

    rng = random.Random(SEED)
    picked = list(DEEP)
    for repo in sorted({r["project"] for r in rows}):
        # Top each repo up to 2, counting any deep-run function it already has
        have = sum(1 for d in DEEP if by_id[d]["project"] == repo)
        pool = [r["id"] for r in rows if r["project"] == repo and r["id"] not in DEEP]
        picked += rng.sample(pool, PER_REPO - have)

    drawn = [p for p in picked if p not in DEEP]
    print(f"time-gap functions ({len(picked)}): 4 deep-run + {len(drawn)} drawn with seed {SEED}\n")
    for fid in sorted(picked):
        r = by_id[fid]
        print(f"  {fid:<18} {r['project']:<13} {r['group']}  {'deep-run' if fid in DEEP else 'drawn'}")

    # Shown for the record; the rule doesn't balance cells, only repos
    print("\nper repo:", dict(sorted(Counter(by_id[p]["project"] for p in picked).items())))
    print("per cell:", dict(sorted(Counter(by_id[p]["group"] for p in picked).items())))
    print("\nfor generate.py --ids:")
    print(" ".join(sorted(picked)))


if __name__ == "__main__":
    main()