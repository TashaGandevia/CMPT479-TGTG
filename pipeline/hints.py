"""Stage 1: write the C, O and C+O hint for every sampled function.

DECISIONS.md #13 (option A + ii): each hint uses the same barrier sentence for
every function that's low on that dimension, and an honest "no major ...
barriers were found" line for functions that aren't. Hints only describe
barriers, never what the function should do.

Writes data/hints_co.csv. The original CTS hints (data/hints.csv, #5) are
archived and no longer used.

Usage (from TGTG/):
  python3 pipeline/hints.py --dry-run   # print the summary, write nothing
  python3 pipeline/hints.py             # write data/hints_co.csv
"""
import argparse
import csv
from collections import defaultdict
from statistics import mean

from common import CELLS, ROOT, load_sample

OUT = ROOT / "data" / "hints_co.csv"
INTRO = "This function may be hard to test because:"

# The sample's c_level / o_level columns say which barriers a function has
# (L = low score = hard to test), so the hint follows the cell it was drawn in
DIMENSIONS = {"c_level": "Controllability", "o_level": "Observability"}

# Same sentences as the original hints (option A), based on the paper's
# definitions. They describe the barrier only, never the expected behaviour,
# so a hint can't leak what the right answer is.
BARRIERS = {
    "Controllability": "its behaviour depends on things a test can't set through its parameters "
                       "(globals, closure variables or hard-coded dependencies).",
    "Observability": "its effects are hard to see from outside: it returns little or nothing "
                     "and may change state that a test can't read directly.",
}


def hint_text(row, dims):
    """The text for one condition: a bullet per barrier the function has, then
    one honest line for the dimensions it doesn't have trouble with (option ii)."""
    weak = [d for d in dims if row[col_for(d)] == "L"]
    fine = [d for d in dims if row[col_for(d)] == "H"]
    lines = []
    if weak:
        lines.append(INTRO)
        lines += [f"- {d}: {BARRIERS[d]}" for d in weak]
    if fine:
        lines.append(f"No major {' or '.join(d.lower() for d in fine)} barriers were found.")
    return "\n".join(lines)


def col_for(dim):
    return next(col for col, label in DIMENSIONS.items() if label == dim)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="print the summary, don't write the CSV")
    args = ap.parse_args()

    out_rows = []
    for row in load_sample():
        out_rows.append({
            "id": row["id"], "project": row["project"], "function": row["function"],
            "group": row["group"], "c_level": row["c_level"], "o_level": row["o_level"],
            "c_hint": hint_text(row, ["Controllability"]),
            "o_hint": hint_text(row, ["Observability"]),
            "co_hint": hint_text(row, ["Controllability", "Observability"]),
        })

    # Summary: mean hint length per condition and cell, so the team can see how
    # far apart the barrier hints and the "none found" lines are (#13)
    lengths = defaultdict(list)
    for r in out_rows:
        for cond in ("c_hint", "o_hint", "co_hint"):
            lengths[(cond, r["group"])].append(len(r[cond].split()))
    print("mean words per hint:")
    print(f"{'':<9}" + "".join(f"{cell:>6}" for cell in CELLS))
    for cond in ("c_hint", "o_hint", "co_hint"):
        print(f"{cond:<9}" + "".join(f"{mean(lengths[(cond, cell)]):>6.0f}" for cell in CELLS))

    if args.dry_run:
        return
    with open(OUT, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(out_rows[0]))
        writer.writeheader()
        writer.writerows(out_rows)
    print(f"wrote {len(out_rows)} rows to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()