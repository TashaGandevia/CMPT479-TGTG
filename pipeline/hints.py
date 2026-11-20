"""Stage 1: work out why each sampled function is hard to test.

Applies the DECISIONS.md #5 rule to the CTS scores in the sample and writes
data/hints.csv. Hints only describe barriers, never what the function should
do, and only the guided prompt uses them.

Usage (from TGTG/):
  python3 pipeline/hints.py --dry-run   # print the summary, write nothing
  python3 pipeline/hints.py             # write data/hints.csv
"""
import argparse
import csv
from collections import Counter

from common import ROOT, load_sample

OUT = ROOT / "data" / "hints.csv"
THRESHOLD = 0.5   # #5: a dimension below this counts as a barrier
MAX_DIMS = 3      # #5: keep at most this many
NO_BARRIERS = "No major testing barriers were found."

# Same column -> label mapping as scripts/sample_functions.py, so the
# alphabetical tie-break works the same way the sampler's did
DIMENSIONS = {
    "C_norm": "Controllability",
    "O_norm": "Observability",
    "BC_norm": "Branching complexity",
    "AC_norm": "Async complexity",
    "EC_norm": "Event-driven complexity",
    "EL_norm": "Encapsulation (hidden state)",
    "SEI_norm": "Side effects",
}

# One sentence per dimension, based on the paper's definitions. Each one
# describes the barrier only, never the expected behaviour, so the guided
# prompt can't leak what the right answer is.
BARRIERS = {
    "Controllability": "its behaviour depends on things a test can't set through its parameters "
                       "(globals, closure variables or hard-coded dependencies).",
    "Observability": "its effects are hard to see from outside: it returns little or nothing "
                     "and may change state that a test can't read directly.",
    "Branching complexity": "it has many branches, loops or nested conditions, so reaching "
                            "every path takes several different inputs.",
    "Async complexity": "it uses asynchronous code (promises, await, callbacks or timers), so a "
                        "test has to wait for or control when that work finishes.",
    "Event-driven complexity": "it relies on events or listeners, so a test has to trigger "
                               "those events and check what happens after them.",
    "Encapsulation (hidden state)": "it reads or writes hidden state (closure variables, "
                                    "module-level singletons or private fields), so earlier "
                                    "calls can affect later ones.",
    "Side effects": "it has side effects (such as the file system, network, DOM, timers or "
                    "randomness) that a test may need to isolate.",
}


def pick_dimensions(row):
    """Return [(label, score)] for the hint, following the #5 rule."""
    # Sorting (score, label) puts the weakest first and breaks ties alphabetically
    scored = sorted((float(row[col]), label) for col, label in DIMENSIONS.items() if row[col] != "")
    if not scored:
        return []
    below = [(label, s) for s, label in scored if s < THRESHOLD][:MAX_DIMS]
    if below:
        return below
    # Floor: nothing is below 0.5, so use the single weakest dimension,
    # unless every dimension is a perfect 1.0 (then there's no barrier at all)
    weakest_score, weakest_label = scored[0]
    return [(weakest_label, weakest_score)] if weakest_score < 1.0 else []


def hint_text(dims):
    """The exact text that goes into the guided prompt."""
    if not dims:
        return NO_BARRIERS
    lines = [f"- {label}: {BARRIERS[label]}" for label, _ in dims]
    return "This function may be hard to test because:\n" + "\n".join(lines)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="print the summary, don't write the CSV")
    args = ap.parse_args()

    out_rows = []
    for row in load_sample():
        dims = pick_dimensions(row)
        out_rows.append({
            "id": row["id"], "project": row["project"], "function": row["function"],
            "group": row["group"], "n_dims": len(dims),
            "dimensions": "; ".join(label for label, _ in dims),
            "scores": "; ".join(f"{score:.4f}" for _, score in dims),
            "hint": hint_text(dims),
        })

    # Summary: how many dimensions each group gets, and how long the hints are
    # (the generic-advice prompt gets matched to the average length)
    for (group, n), k in sorted(Counter((r["group"], r["n_dims"]) for r in out_rows).items()):
        print(f"{group:<5} {n} dimension(s): {k} functions")
    words = [len(r["hint"].split()) for r in out_rows]
    print(f"hint length: mean {sum(words) / len(words):.1f} words, min {min(words)}, max {max(words)}")
    print("no-barrier functions:", [r["id"] for r in out_rows if r["n_dims"] == 0] or "none")

    if args.dry_run:
        return
    with open(OUT, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(out_rows[0]))
        writer.writeheader()
        writer.writerows(out_rows)
    print(f"wrote {len(out_rows)} rows to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()