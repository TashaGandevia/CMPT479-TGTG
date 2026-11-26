"""Stage 2: build the plain, generic and guided prompt for every function.

All three prompts share the same setup, code and entry point (DECISIONS.md
#3 and #4). The only difference is one "Testing notes" section:
  plain    no notes
  generic  general testing advice, one text per CTS group (#12)
  guided   the CTS hint from data/hints.csv (#5)

Writes prompts/<id>/<condition>.txt and prompts/manifest.csv. The prompts get
committed before any generation, so nothing can be tweaked after seeing results.

Usage (from TGTG/):
  python3 pipeline/build_prompts.py --dry-run          # check lengths, write nothing
  python3 pipeline/build_prompts.py --show preact-L1   # print one function's 3 prompts
  python3 pipeline/build_prompts.py                    # write prompts/
"""
import argparse
import csv
import hashlib
import re
from statistics import mean
from textwrap import dedent

from common import CONDITIONS, REPOS, ROOT, load_repo_config, load_sample

OUT = ROOT / "prompts"
HINTS = ROOT / "data" / "hints.csv"
# Only exported / entry_point / entry_file go into the prompt. The notes column
# holds our hand-traced call chains and is deliberately NOT sent to the LLM
# (it overlaps with the controllability hint; see DECISIONS.md #4).
ENTRY_POINTS = ROOT / "data" / "entry_points_co.csv"   # keyed by C x O sample IDs
TEST_DIR = "tgtg-tests"     # the folder run_tests.py places the test in
MAX_HEADER_LINES = 80       # stops a long import list from dominating the prompt
LENGTH_TOLERANCE = 0.15     # generic text must be within 15% of the group's mean hint (#12)
ENTRY_MAX_LINES = 80        # longer entry points only show their first line

# DECISIONS #12: one generic text per CTS group, matched to that group's mean
# hint length. Same shape as the hints (intro line + bullets) but nothing
# specific to the function. Frozen with the prompts, so no edits after generation.
GENERIC = {
    "high": (
        "Some general advice for writing these tests:\n"
        "- Check results: assert on return values and on any state the code changes, "
        "not only that it runs without throwing."
    ),
    "low": (
        "Some general advice for writing these tests:\n"
        "- Check results: assert on return values and on any state the code changes, "
        "not only that it runs without throwing.\n"
        "- Cover different cases: use a range of inputs, including edge cases and "
        "invalid values.\n"
        "- Keep tests independent: give each test fresh inputs so one test can't "
        "affect another."
    ),
}

RUNNER_NAMES = {"mocha": "Mocha", "jest": "Jest", "vitest": "Vitest"}

# The same skeleton for every function and condition. Only {notes} changes
# between conditions, so any difference in results comes from that section.
TEMPLATE = """\
You are writing unit tests for a JavaScript function in the {repo} repository.

## Test setup
{setup}

## Imports and exports of `{file}`
```js
{header}
```

## Function under test
`{name}` in `{file}` (lines {start}-{end}):
```js
{source}
```

## How to reach it
{reach}
{notes}
## Task
Write a test file for `{name}` that checks its behaviour. Reply with the complete test file in a single ```js code block and nothing else.
"""

# Statements the header keeps. Exported functions/classes only show their
# signature, since option C is the file's interface, not its whole body.
SIGNATURE_ONLY = re.compile(
    r"^(export\s+(default\s+)?(async\s+)?(function\b|class\b|const\b|let\b|var\b)"
    r"|(module\.exports|exports\.[\w$]+)\s*=\s*(async\s+)?(function\b|class\b|\(.*\)\s*=>|[\w$]+\s*=>))")
KEEP_WHOLE = re.compile(r"^(import\b|export\b|module\.exports\b|exports\.[\w$]+\s*=)")
VARIABLE = re.compile(r"^(const|let|var)\b")


def load_csv(path):
    with open(path, newline="", encoding="utf-8") as fh:
        return {r["id"]: r for r in csv.DictReader(fh)}


def depth_change(line):
    """Net bracket depth on one line. Good enough for import/export statements."""
    return sum(line.count(c) for c in "([{") - sum(line.count(c) for c in ")]}")


def statement_end(lines, i, limit=40):
    """Index just past the statement starting at line i, once its brackets balance.
    None if they don't balance within `limit` lines (then the team skips it)."""
    depth = 0
    for j in range(i, min(i + limit, len(lines))):
        depth += depth_change(lines[j])
        if depth <= 0:
            return j + 1
    return None


def header_lines(lines, start, end):
    """Top-level imports, requires and exports of the file (option C).
    Only looks at lines starting in column 0 and skips the target function itself."""
    out, i = [], 0
    while i < len(lines):
        line = lines[i]
        if start - 1 <= i <= end - 1 or not line.strip() or line[0].isspace():
            i += 1
            continue
        if SIGNATURE_ONLY.match(line):
            # Keep the signature (it can wrap over a few lines), then cut the body
            j = i
            while j < min(i + 5, len(lines) - 1) and not lines[j].rstrip().endswith(("{", ";")):
                j += 1
            sig = [l.rstrip() for l in lines[i:j + 1]]
            if sig[-1].endswith("{"):
                sig[-1] += " ... }"
            out.extend(sig)
            i = j + 1
            continue
        if KEEP_WHOLE.match(line):
            j = statement_end(lines, i) or i + 1
            out.extend(l.rstrip() for l in lines[i:j])
            i = j
            continue
        if VARIABLE.match(line):
            # A const/let/var only counts if it's a require (can span lines in webpack)
            j = statement_end(lines, i, limit=10)
            if j and "require(" in "".join(lines[i:j]):
                out.extend(l.rstrip() for l in lines[i:j])
                i = j
                continue
        i += 1
    if len(out) > MAX_HEADER_LINES:
        out = out[:MAX_HEADER_LINES] + [f"// ... {len(out) - MAX_HEADER_LINES} more lines not shown"]
    return "\n".join(out) or "// (no top-level imports or exports)"


def setup_text(repo, cfg, fid, file):
    """Per-repo setup from repos.json (what the pilot taught us). Same in every condition."""
    runner, esm = cfg["runner"], cfg["imports"] == "import"
    lines = [
        f"- Test runner: {RUNNER_NAMES[runner]}.",
        "- Module system: ES modules (`import`)." if esm else "- Module system: CommonJS (`require`).",
        f"- The test file is saved as `{TEST_DIR}/{fid}.test.js` in the repository root, so paths "
        f"to the source start with `../` (for example `../{file}`).",
    ]
    if runner == "mocha":
        lines.append(f"- `describe` and `it` are globals. Use Node's `assert` module for assertions "
                     f"and `{cfg['mock_lib']}` for mocks or stubs.")
    elif runner == "jest" and esm:
        lines.append("- `describe`, `it` and `expect` are globals. For mocks, import `jest` from `@jest/globals`.")
    elif runner == "jest":
        lines.append("- `describe`, `it`, `expect` and `jest` are globals.")
    else:
        lines.append("- Import `describe`, `it`, `expect` and `vi` from `vitest`.")
    lines.append("- Only this one file is run. Don't change other files or add new dependencies.")
    return "\n".join(lines)


def name_list(names):
    """'render; hydrate' -> '`render` or `hydrate`'."""
    parts = [f"`{n.strip()}`" for n in names.split(";")]
    return parts[0] if len(parts) == 1 else ", ".join(parts[:-1]) + " or " + parts[-1]


def reach_text(row, ep):
    """DECISIONS #4: how to reach the function. Shared context, not part of the hint."""
    name, file = row["function"], row["file"]
    if ep is None:
        return f"`{name}` is exported from `{file}`, so the test can import it directly."
    if ep["exported"] == "on require":
        # Module-level IIFE (only node-restify-LL2): it runs when the file is first
        # required, and the module exports what it returns, not the function itself.
        # Has to come before the fallback check, since its entry_point is blank.
        return (f"`{name}` is not exported. It runs when `{ep['entry_file']}` is first "
                f"required, and the module exports its return value. Test it by "
                f"requiring that module.")
    if not ep["entry_point"]:
        # Fallback (only parcel-L2 in the original sample): no public entry point,
        # so the model decides
        return f"`{name}` is not exported and has no public entry point. Choose how the test reaches it."
    if ep["exported"].startswith("as "):
        # Exported under another name (original sample only)
        return (f"`{name}` is exported from `{ep['entry_file']}` under the name "
                f"`{ep['entry_point']}`. Import it by that name.")
    return (f"`{name}` is not exported. Test it through {name_list(ep['entry_point'])}, "
            f"which `{ep['entry_file']}` exports.")


def entry_source(lines, name):
    """The entry point's code, so the model can see how it calls the target
    (e.g. pause() returns a (req, res, next) handler). Long ones only show
    their first line. None if the team can't find it at the top of the file."""
    pattern = re.compile(
        rf"^(export\s+(default\s+)?)?((async\s+)?function\*?\s*{re.escape(name)}\s*\("
        rf"|(const|let|var|class)\s+{re.escape(name)}\b)")
    for i, line in enumerate(lines):
        if pattern.match(line):
            j = statement_end(lines, i, limit=ENTRY_MAX_LINES)
            return "".join(lines[i:j]).rstrip() if j else line.rstrip() + " ... }"
    return None

def build_all():
    """Return {(id, condition): prompt text}, the hints and a list of warnings."""
    cfgs, hints, entries = load_repo_config(), load_csv(HINTS), load_csv(ENTRY_POINTS)
    files, prompts, warnings = {}, {}, []

    def read_lines(path):
        # Several functions share a file, so the team reads each one only once
        if path not in files:
            files[path] = path.read_text(encoding="utf-8").splitlines(keepends=True)
        return files[path]

    for row in load_sample():
        fid, repo, file = row["id"], row["project"], row["file"]
        lines = read_lines(REPOS / repo / file)

        source = dedent("".join(lines[row["start"] - 1:row["end"]])).rstrip()
        # Sanity check: the line range should start at the function we sampled
        if row["function"] not in source.splitlines()[0]:
            warnings.append(f"{fid}: `{row['function']}` not on the first line of its range")
        if hints[fid]["group"] != row["group"]:
            warnings.append(f"{fid}: group in hints.csv doesn't match the sample")

        # How to reach it (#4), plus the entry point's code (#3 option C), the same
        # in every condition. Skipped for "exported as" rows (the entry is the
        # function itself) and the fallback (no entry point)
        ep = entries.get(fid)
        reach = reach_text(row, ep)
        if ep and ep["entry_point"] and not ep["exported"].startswith("as "):
            first = ep["entry_point"].split(";")[0].split()[0]
            code = entry_source(read_lines(REPOS / repo / ep["entry_file"]), first)
            if code:
                reach += f"\n\n`{first}` in `{ep['entry_file']}`:\n```js\n{dedent(code)}\n```"
            else:
                warnings.append(f"{fid}: entry point `{first}` not found in {ep['entry_file']}, "
                                "so the prompt only names it")

        shared = dict(repo=repo, file=file, name=row["function"], start=row["start"], end=row["end"],
                      setup=setup_text(repo, cfgs[repo], fid, file),
                      header=header_lines(lines, row["start"], row["end"]),
                      source=source, reach=reach)
        # The only part that changes between conditions
        notes = {"plain": None, "generic": GENERIC[row["group"]], "guided": hints[fid]["hint"]}
        for cond in CONDITIONS:
            block = f"\n## Testing notes\n{notes[cond]}\n" if notes[cond] else ""
            prompts[(fid, cond)] = TEMPLATE.format(notes=block, **shared)
    return prompts, hints, warnings

def check_lengths(hints):
    """#12: each group's generic text should be about as long as its hints."""
    ok = True
    for group in ("low", "high"):
        words = [len(h["hint"].split()) for h in hints.values() if h["group"] == group]
        target, generic = mean(words), len(GENERIC[group].split())
        off = abs(generic - target) / target
        ok &= off <= LENGTH_TOLERANCE
        verdict = "OK" if off <= LENGTH_TOLERANCE else "ADJUST the generic text"
        print(f"{group:<5} hints: mean {target:.1f} words (min {min(words)}, max {max(words)}) | "
              f"generic: {generic} words ({off:.0%} off) -> {verdict}")
    return ok


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="print the checks, write nothing")
    ap.add_argument("--show", metavar="ID", help="print the 3 prompts for one function, write nothing")
    args = ap.parse_args()

    prompts, hints, warnings = build_all()

    if args.show:
        for cond in CONDITIONS:
            print(f"\n{'=' * 30} {args.show} / {cond} {'=' * 30}\n{prompts[(args.show, cond)]}")
        return

    lengths_ok = check_lengths(hints)
    for cond in CONDITIONS:
        words = [len(p.split()) for (_, c), p in prompts.items() if c == cond]
        print(f"{cond:<8} {len(words)} prompts, mean {mean(words):.0f} words, max {max(words)}")
    print("warnings:", "\n  " + "\n  ".join(warnings) if warnings else "none")

    if args.dry_run:
        return
    if not lengths_ok:
        raise SystemExit("generic text isn't length-matched (#12); fix GENERIC before writing prompts")

    manifest = []
    for (fid, cond), text in sorted(prompts.items()):
        dest = OUT / fid / f"{cond}.txt"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(text, encoding="utf-8")
        # The hash lets generate.py prove which frozen prompt it sent
        manifest.append({"id": fid, "condition": cond, "words": len(text.split()),
                         "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest()})
    with open(OUT / "manifest.csv", "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(manifest[0]))
        writer.writeheader()
        writer.writerows(manifest)
    print(f"wrote {len(manifest)} prompts to {OUT.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()