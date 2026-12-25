"""Verify project-specific links that OpenSpec syntax validation cannot check."""

import json
import os
import re
import subprocess
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[2])
os.environ.update(OPENSPEC_TELEMETRY="0", DO_NOT_TRACK="1")


def need(ok, msg):
    if not ok:
        raise SystemExit("OpenSpec · " + msg)


def body(path):
    text = Path(path).read_text().strip()
    need(text, str(path))
    return text


def main():
    mapping = json.loads(body("openspec/mkt-map.json"))
    need(list(mapping) == [f"T{i:02}" for i in range(1, 29)], "T01–T28")
    route = body("docs/MKT-ROUTING.md")
    matrix = body("docs/OPENSPEC-MATRIX.md")
    plan = body("docs/Mai-Kiem-Tra-Plan.md")
    root = Path("openspec/changes")
    active = {p.name for p in root.iterdir() if p.is_dir() and p.name != "archive"}
    specs = Path("openspec/specs")
    caps = set()
    qa = set()
    for key, r in mapping.items():
        name = r["change"]
        need(re.fullmatch(key.lower() + r"-[a-z0-9-]+", name), key + " slug")
        need(
            f"| {r['phase']} · {key} | `{r['owner']}` |" in route and f"- [ ] {key} ·" in plan,
            key + " plan/owner",
        )
        need(all(x in mapping and x < key for x in r["depends"]), key + " dependency")
        need(r["tests"] == [key + "-A", key + "-B"], key + " tests")
        row = next((l for l in matrix.splitlines() if f"· {key} |" in l), "")
        need(
            all(
                x in row
                for x in [name, r["owner"], *r["tests"], *r["capabilities"], *r["depends"], *r["qa"]]
            ),
            key + " traceability",
        )
        qa.update(r["qa"])
        candidates = [p for p in [root / name, *(root / "archive").glob("*-" + name)] if p.is_dir()]
        need(len(candidates) == 1, key + " thiếu hoặc trùng change")
        d = candidates[0]
        archived = d.parent.name == "archive"
        active.discard(name)
        for a in (".openspec.yaml", "proposal.md", "design.md", "tasks.md"):
            body(d / a)
        tasks = body(d / "tasks.md")
        need(
            len(re.findall(r"^- \[[ xX]\] ", tasks, re.M)) >= 4 and all(x in tasks for x in r["tests"]),
            key + " tasks",
        )
        if archived:
            need("- [ ]" not in tasks, key + " archive còn task")
        found = []
        for cap in r["capabilities"]:
            caps.add(cap)
            delta = body(d / "specs" / cap / "spec.md")
            ids = re.findall(r"^### Requirement: MKT-(T\d{2}-[AB])\b", delta, re.M)
            need(ids and all(f"#### Scenario: {x} " in delta for x in ids), key + " scenarios")
            found.extend(ids)
            if archived:
                current = body(specs / cap / "spec.md")
                need(
                    all(current.count("### Requirement: MKT-" + i + " ") == 1 for i in ids),
                    key + " sync",
                )
        need(sorted(found) == r["tests"], key + " missing or duplicate requirement")
    need(len(caps) == 18 and qa == {f"QA{i:02}" for i in range(1, 13)}, "capabilities / QA")
    need(not any(re.match(r"t\d\d-", x) for x in active), "unmapped ticket change")
    subprocess.run(["openspec", "validate", "--all", "--strict", "--no-interactive"], check=True)
    print("PASS · 28 tickets · 18 capabilities · 56 scenarios · QA01–QA12")


if __name__ == "__main__":
    main()
