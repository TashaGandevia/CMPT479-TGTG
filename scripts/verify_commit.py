# Checks that functions from the paper's CSV appear at the same
# file and line in the currently checked-out repo.

import csv, sys

csv_path, repo_path = sys.argv[1], sys.argv[2]
rows = [r for r in csv.DictReader(open(csv_path, newline=""))
        if r["function"] != "<anonymous>"]

found = 0
for r in rows:
    try:
        lines = open(f"{repo_path}/{r['file']}", encoding="utf-8",
                     errors="ignore").read().split("\n")
        if r["function"].lower() in lines[int(r["line"]) - 1].lower():
            found += 1
    except (FileNotFoundError, IndexError):
        pass

print(f"{found}/{len(rows)} functions found ({found/len(rows):.1%})")