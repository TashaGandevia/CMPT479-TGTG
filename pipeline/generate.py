"""Stage 3: send the frozen prompts to the model and save the generated tests.

Uses the Message Batches API (DECISIONS.md #1): half the price, results
within 24 h. Three steps, each safe to re-run:

  submit   send every prompt that doesn't have a result yet, as one batch
  status   show how far along the open batches are
  collect  save the results of finished batches

Every suite gets runs/<id>/<condition>-r<rep>/ with:
  test.js          the code block from the response ("" if there isn't one)
  response.txt     the full text of the response
  generation.json  model, batch, prompt hash, tokens, stop reason, status

Usage (from TGTG/):
  python3 pipeline/generate.py submit --reps 1 --dry-run   # count requests, send nothing
  python3 pipeline/generate.py submit --reps 1             # r1 for all 96 functions
  python3 pipeline/generate.py status
  python3 pipeline/generate.py collect --wait              # wait for open batches, then save
"""
import argparse
import csv
import hashlib
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import anthropic
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request

from common import ALL_CONDITIONS, CONDITIONS, REPEATS, ROOT, RUNS, load_sample

PROMPTS = ROOT / "prompts"
MODEL = "claude-sonnet-5-5"   # DECISIONS #1
EFFORT = "high"               # #1: this model's default, written out so it can't drift
MAX_TOKENS = 16000            # #2: thinking counts toward this, so it's set high
# Batch prices for claude-sonnet-5-5 in $ per million tokens (half the standard
# $2 / $10). Only used to print a cost estimate after collecting
PRICE_IN, PRICE_OUT = 1.00, 5.00
POLL_S = 60
FENCE_OPEN = re.compile(r"^```\s*(js|javascript|mjs|cjs|jsx)?\s*$", re.IGNORECASE)


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def load_env():
    """Read TGTG/.env (git-ignored) so nobody has to export the key by hand."""
    path = ROOT / ".env"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def client():
    load_env()
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY isn't set (put it in TGTG/.env)")
    return anthropic.Anthropic()


def custom_id(fid, cond, rep):
    # The Batch API only allows letters, digits, _ and - in request IDs
    return f"{fid}__{cond}__r{rep}"


def suite_dir(runs_dir, fid, cond, rep):
    return runs_dir / fid / f"{cond}-r{rep}"


def load_records(runs_dir):
    """One JSON record per submitted batch, kept in runs/_batches/ for reproducibility."""
    folder = runs_dir / "_batches"
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(folder.glob("*.json"))] \
        if folder.exists() else []


def save_record(runs_dir, record):
    folder = runs_dir / "_batches"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{record['batch_id']}.json").write_text(json.dumps(record, indent=2), encoding="utf-8")


def load_manifest():
    with open(PROMPTS / "manifest.csv", newline="", encoding="utf-8") as fh:
        return {(r["id"], r["condition"]): r["sha256"] for r in csv.DictReader(fh)}


def read_prompt(fid, cond, manifest):
    """The frozen prompt, checked against the hash build_prompts.py wrote."""
    text = (PROMPTS / fid / f"{cond}.txt").read_text(encoding="utf-8")
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    if digest != manifest[(fid, cond)]:
        sys.exit(f"prompts/{fid}/{cond}.txt doesn't match manifest.csv: prompts changed after the freeze")
    return text, digest


def prompts_committed():
    """True if prompts/ is committed with no local changes, i.e. the freeze happened."""
    def git(*args):
        return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return bool(git("ls-files", "prompts/manifest.csv").strip()) and not git("status", "--porcelain", "--", "prompts").strip()


def extract_code(text):
    """The test file from the response: from the first ```js fence to the last
    closing fence (so a ``` inside a test string doesn't cut it short).
    Returns (code or None, number of fence lines)."""
    lines = text.splitlines()
    fences = sum(1 for l in lines if l.strip().startswith("```"))
    start = next((i for i, l in enumerate(lines) if FENCE_OPEN.match(l.strip())), None)
    if start is None:
        return None, fences
    end = max((i for i, l in enumerate(lines) if i > start and l.strip() == "```"), default=None)
    if end is None:
        return None, fences
    return "\n".join(lines[start + 1:end]).rstrip() + "\n", fences


def save_suite(runs_dir, record, info, msg):
    """Write test.js, response.txt and generation.json for one response."""
    text = "".join(b.text for b in msg.content if b.type == "text")
    code, fences = extract_code(text)
    # Same rules for every condition (DECISIONS #1 and #2)
    if msg.stop_reason == "refusal":
        status = "refused"
    elif msg.stop_reason == "max_tokens":
        status = "truncated"
    elif code is None:
        status = "no_code"
    else:
        status = "ok"

    d = suite_dir(runs_dir, info["id"], info["condition"], info["rep"])
    d.mkdir(parents=True, exist_ok=True)
    # run_tests.py skips folders without test.js, so failed responses still get an empty one
    (d / "test.js").write_text(code or "", encoding="utf-8")
    (d / "response.txt").write_text(text, encoding="utf-8")
    details = getattr(msg, "stop_details", None)
    gen = {
        "id": info["id"], "condition": info["condition"], "rep": info["rep"],
        "status": status, "truncated": status == "truncated",
        "stop_reason": msg.stop_reason,
        "refusal_category": getattr(details, "category", None) if details else None,
        "model": record["model"], "response_model": msg.model,
        "effort": record["effort"], "max_tokens": record["max_tokens"],
        "batch_id": record["batch_id"],
        "custom_id": custom_id(info["id"], info["condition"], info["rep"]),
        "submitted_at": record["submitted_at"], "collected_at": now(),
        "prompt_sha256": info["prompt_sha256"],
        "input_tokens": msg.usage.input_tokens, "output_tokens": msg.usage.output_tokens,
        "code_fences": fences,
    }
    (d / "generation.json").write_text(json.dumps(gen, indent=2), encoding="utf-8")
    return gen


def cmd_submit(args, runs_dir):
    if not args.allow_uncommitted and not prompts_committed():
        sys.exit("prompts/ isn't committed yet. Commit it first (the freeze), "
                 "or use --allow-uncommitted for a plumbing check")
    manifest = load_manifest()
    # Requests already in a batch that hasn't been collected yet aren't sent twice
    pending = {cid for r in load_records(runs_dir) if not r.get("collected_at") for cid in r["requests"]}
    requests, meta = [], {}
    for row in load_sample():
        if args.ids and row["id"] not in args.ids:
            continue
        for cond in args.conditions:
            for rep in range(1, args.reps + 1):
                cid = custom_id(row["id"], cond, rep)
                done = (suite_dir(runs_dir, row["id"], cond, rep) / "generation.json").exists()
                if done or cid in pending:
                    continue
                text, digest = read_prompt(row["id"], cond, manifest)
                requests.append(Request(custom_id=cid, params=MessageCreateParamsNonStreaming(
                    model=MODEL, max_tokens=MAX_TOKENS,
                    output_config={"effort": EFFORT},
                    messages=[{"role": "user", "content": text}],
                )))
                meta[cid] = {"id": row["id"], "condition": cond, "rep": rep, "prompt_sha256": digest}

    print(f"{len(requests)} requests to send ({MODEL}, effort {EFFORT}, max_tokens {MAX_TOKENS})")
    if not requests or args.dry_run:
        return
    batch = client().messages.batches.create(requests=requests)
    save_record(runs_dir, {"batch_id": batch.id, "submitted_at": now(), "model": MODEL,
                           "effort": EFFORT, "max_tokens": MAX_TOKENS, "requests": meta,
                           "collected_at": None, "not_saved": {}})
    print(f"submitted batch {batch.id}")


def cmd_status(args, runs_dir):
    open_batches = [r for r in load_records(runs_dir) if not r.get("collected_at")]
    if not open_batches:
        print("no open batches")
        return
    c = client()
    for r in open_batches:
        b = c.messages.batches.retrieve(r["batch_id"])
        n = b.request_counts
        print(f"{r['batch_id']}  {b.processing_status:<11} processing={n.processing} "
              f"succeeded={n.succeeded} errored={n.errored} canceled={n.canceled} expired={n.expired}")


def cmd_collect(args, runs_dir):
    open_batches = [r for r in load_records(runs_dir) if not r.get("collected_at")]
    if not open_batches:
        print("no open batches")
        return
    c = client()
    counts, tokens_in, tokens_out, warnings = {}, 0, 0, []
    for record in open_batches:
        while True:
            b = c.messages.batches.retrieve(record["batch_id"])
            if b.processing_status == "ended" or not args.wait:
                break
            print(f"{record['batch_id']}: {b.request_counts.processing} still processing, "
                  f"checking again in {POLL_S} s")
            time.sleep(POLL_S)
        if b.processing_status != "ended":
            print(f"{record['batch_id']}: not finished ({b.processing_status}), run collect again later")
            continue

        for result in c.messages.batches.results(record["batch_id"]):
            kind = result.result.type
            if kind != "succeeded":
                # The API failed, not the model: nothing is saved, so the next submit sends it again
                err = getattr(getattr(result.result, "error", None), "type", "")
                record["not_saved"][result.custom_id] = f"{kind} {err}".strip()
                counts[f"not saved ({kind})"] = counts.get(f"not saved ({kind})", 0) + 1
                continue
            gen = save_suite(runs_dir, record, record["requests"][result.custom_id], result.result.message)
            counts[gen["status"]] = counts.get(gen["status"], 0) + 1
            tokens_in += gen["input_tokens"]
            tokens_out += gen["output_tokens"]
            if gen["status"] == "ok" and gen["code_fences"] > 2:
                warnings.append(f"{gen['custom_id']}: {gen['code_fences']} fence lines, check test.js")
        record["collected_at"] = now()
        save_record(runs_dir, record)

    print("summary:", counts or "nothing collected")
    cost = tokens_in / 1e6 * PRICE_IN + tokens_out / 1e6 * PRICE_OUT
    print(f"tokens: {tokens_in:,} in, {tokens_out:,} out, about ${cost:.2f} at batch prices")
    print("warnings:", "\n  " + "\n  ".join(warnings) if warnings else "none")


def main():
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--runs-dir", default=str(RUNS.relative_to(ROOT)),
                        help="where suites go (default runs/; use results/plumbing for a test)")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("submit", parents=[common], help="send prompts as a batch")
    s.add_argument("--reps", type=int, choices=range(1, REPEATS + 1), default=REPEATS)
    s.add_argument("--ids", nargs="+", help="only these function IDs")
    # spec_hint (round 2) has to be asked for by name, so the default still means round 1's four
    s.add_argument("--conditions", nargs="+", choices=ALL_CONDITIONS, default=CONDITIONS)
    s.add_argument("--dry-run", action="store_true", help="count the requests, send nothing")
    s.add_argument("--allow-uncommitted", action="store_true",
                   help="skip the freeze check (plumbing check only)")
    sub.add_parser("status", parents=[common], help="show open batches")
    c = sub.add_parser("collect", parents=[common], help="save finished batches")
    c.add_argument("--wait", action="store_true", help=f"check every {POLL_S} s until done")

    args = ap.parse_args()
    runs_dir = Path(args.runs_dir)
    runs_dir = runs_dir if runs_dir.is_absolute() else ROOT / runs_dir
    {"submit": cmd_submit, "status": cmd_status, "collect": cmd_collect}[args.cmd](args, runs_dir)


if __name__ == "__main__":
    main()