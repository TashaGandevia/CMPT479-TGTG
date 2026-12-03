"""Round 2: write the function-specific hint (spec_hint) for every sampled function.

DECISIONS.md #17: each hint lists only the facts in data/spec_facts_co.csv, which come
from the paper's analyzer (patched to keep names, scores checked unchanged) plus the one
hint-only observability rule (changes made through the function's own inputs or `this`).
Hints describe what the function depends on and where its effects go, never what it
should do. The wording table is in #17.

Writes data/hints_spec.csv. Round 1's data/hints_co.csv is never touched.

Usage (from TGTG/):
  python3 pipeline/spec_hints.py --dry-run          # print the summary, write nothing
  python3 pipeline/spec_hints.py --show preact-HH1  # print one function's hint, write nothing
  python3 pipeline/spec_hints.py                    # write data/hints_spec.csv
"""
import argparse
import csv
from collections import defaultdict
from statistics import mean

from common import CELLS, ROOT

FACTS = ROOT / "data" / "spec_facts_co.csv"
OUT = ROOT / "data" / "hints_spec.csv"
INTRO = "What a static analysis found about this function:"


def split(value):
    # The facts CSV stores lists as "a, b, c"; empty means nothing was found
    return [n for n in value.split(", ") if n]


def code(names):
    return ", ".join(f"`{n}`" for n in names)


def input_write(entry):
    # "stack (push)" -> ("stack", "push"); "comment.leading" -> ("comment.leading", None)
    if entry.endswith(")") and " (" in entry:
        name, method = entry[:-1].split(" (", 1)
        return name, method
    return entry, None


def c_line(f):
    parts = []
    n = int(f["params"])
    parts.append("takes no parameters" if n == 0 else "takes 1 parameter" if n == 1 else f"takes {n} parameters")

    # The analyzer files the built-in `arguments` object under globals, which would mislead the model
    globals_ = split(f["globals"])
    if "arguments" in globals_:
        parts.append("reads its inputs through `arguments` instead of named parameters")
        globals_ = [g for g in globals_ if g != "arguments"]

    imports, closures, newables = split(f["imports"]), split(f["closures"]), split(f["newables"])
    if imports:
        parts.append(f"uses imported names: {code(imports)}")
    if closures:
        parts.append(f"uses names defined outside the function in its file: {code(closures)}")
    if globals_:
        parts.append(f"uses globals: {code(globals_)}")
    if newables:
        parts.append(f"creates its own instances with `new`: {code(newables)}")
    if not (imports or closures or globals_ or newables):
        parts.append("uses no names from outside the function")
    return "; ".join(parts)


def o_line(f):
    returns = f["has_return"] == "True"
    io = split(f["io_writes"])
    hidden = split(f["hidden_writes"])

    # Input writes already shown as I/O (e.g. parent.textContent, res.set) aren't repeated
    inputs = []
    for entry in split(f["input_writes"]):
        name, method = input_write(entry)
        key = f"{name}.{method}" if method else name
        if key in io:
            continue
        inputs.append(f"{name}.{method}(…)" if method else name)

    parts = ["returns a value" if returns else "returns no value"]
    if int(f["logs"]):
        parts.append(f"logs to the console ({f['logs']} calls)")
    if hidden:
        parts.append(f"assigns to outer variables: {code(hidden)}")
    if io:
        parts.append(f"uses I/O or DOM APIs: {code(io)}")
    if inputs:
        parts.append(f"changes its inputs or `this`: {code(inputs)}")
    if not returns and len(parts) == 1:
        parts.append("no changes to its inputs, outer variables, I/O or DOM calls were found")
    return "; ".join(parts)


def hint(f):
    return f"{INTRO}\n- Controllability: {c_line(f)}.\n- Observability: {o_line(f)}."


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="print the summary, don't write the CSV")
    ap.add_argument("--show", metavar="ID", help="print one function's hint, write nothing")
    args = ap.parse_args()

    with open(FACTS, newline="", encoding="utf-8") as fh:
        facts = list(csv.DictReader(fh))
    rows = [{"id": f["id"], "project": f["project"], "function": f["function"],
             "group": f["group"], "spec_hint": hint(f)} for f in facts]

    if args.show:
        match = [r for r in rows if r["id"] == args.show]
        print(match[0]["spec_hint"] if match else f"no function with id {args.show}")
        return

    # Summary: hint length per cell, since #17 reports lengths instead of capping lists
    words = defaultdict(list)
    for r in rows:
        words[r["group"]].append(len(r["spec_hint"].split()))
    print(f"{len(rows)} hints; words per hint (mean / min / max):")
    for cell in CELLS:
        w = words[cell]
        print(f"  {cell}: {mean(w):.0f} / {min(w)} / {max(w)}")

    if args.dry_run:
        return
    with open(OUT, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"wrote {len(rows)} rows to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()