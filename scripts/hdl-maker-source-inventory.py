#!/usr/bin/env python3
"""
HDL-Maker — read-only source code size inventory.

Reproduces the counting rules used for docs/hdl-maker-source-code-size-baseline-2026-12-01.md.
Requires Python 3.10+ and git. Does not modify the repository.

Usage:
  python scripts/hdl-maker-source-inventory.py
  python scripts/hdl-maker-source-inventory.py --json path/to/report.json
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent

CHECKPOINTS = [
    ("d68b185", "D5d.0 preparation"),
    ("91b328c", "OPT-3.2 closeout"),
    ("202919c", "OPT-4.1a"),
    ("0f35646", "OPT-4.1b"),
    ("851061a", "OPT-4.1c diagnostic"),
    ("fb993362465b69f219759b194bc9f7d4b0c5bdc8", "OPT-4.1c.3-A baseline (archived)"),
    ("HEAD", "Current committed (HEAD)"),
]

EXCLUDE_DIR_PARTS = {
    "node_modules",
    ".venv",
    ".git",
    ".worktrees",
    "dist",
    "build",
    "__pycache__",
    ".pytest_cache",
    "libs",
    "workspace",
    "release",
}

EXCLUDE_FILE_SUFFIXES = {
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".ico",
    ".svg",
    ".woff",
    ".woff2",
    ".ttf",
    ".eot",
    ".pdf",
    ".zip",
    ".qdb",
    ".qpg",
    ".wlf",
    ".xrf",
    ".fpf",
    ".epf",
    ".lck",
    ".bak",
    ".sb",
    ".bd",
    ".tcl",
    ".ini",
    ".do",
}

SOURCE_EXTS = {
    ".ts",
    ".tsx",
    ".vue",
    ".js",
    ".mjs",
    ".cjs",
    ".py",
    ".css",
    ".scss",
    ".html",
    ".vhd",
    ".vhdl",
    ".sh",
    ".ps1",
    ".md",
    ".json",
}


@dataclass
class LineStats:
    files: int = 0
    physical: int = 0
    blank: int = 0
    comment: int = 0
    code: int = 0


def should_skip_path(rel: str) -> bool:
    p = rel.replace("\\", "/")
    parts = p.split("/")
    for part in parts:
        if part in EXCLUDE_DIR_PARTS:
            return True
    if "/benchmark-results/" in p or p.startswith("benchmark-results/"):
        return True
    if p.endswith("package-lock.json"):
        return True
    low = p.lower()
    if any(low.endswith(s) for s in EXCLUDE_FILE_SUFFIXES):
        return True
    name = Path(p).name
    if name.startswith(".opt32d-") and name.endswith("-working.ts"):
        return True
    return False


def is_comment_line(line: str, ext: str, in_block: bool) -> tuple[bool, bool]:
    s = line.strip()
    if not s:
        return False, in_block
    if ext in {".py", ".sh"} and s.startswith("#"):
        return True, in_block
    if ext in {".vhdl", ".vhd"} and s.startswith("--"):
        return True, in_block
    if ext == ".vue" and s.startswith("<!--"):
        return True, in_block
    if ext in {".ts", ".tsx", ".js", ".mjs", ".vue"}:
        if in_block:
            if "*/" in s:
                return True, False
            return True, True
        if s.startswith("//"):
            return True, in_block
        if s.startswith("/*"):
            if "*/" in s:
                return True, False
            return True, True
    if ext == ".css" and s.startswith("/*"):
        if "*/" in s:
            return True, False
        return True, True
    return False, in_block


def count_content(text: str, ext: str) -> tuple[int, int, int, int]:
    lines = text.splitlines()
    physical = len(lines)
    blank = 0
    comment = 0
    code = 0
    in_block = False
    for line in lines:
        if not line.strip():
            blank += 1
            continue
        is_c, in_block = is_comment_line(line, ext, in_block)
        if is_c:
            comment += 1
        else:
            code += 1
    return physical, blank, comment, code


def lang_for_ext(ext: str) -> str:
    return {
        ".ts": "TypeScript",
        ".tsx": "TypeScript",
        ".vue": "Vue SFC",
        ".js": "JavaScript",
        ".mjs": "JavaScript",
        ".cjs": "JavaScript",
        ".py": "Python",
        ".css": "CSS",
        ".scss": "SCSS",
        ".html": "HTML",
        ".vhd": "VHDL",
        ".vhdl": "VHDL",
        ".sh": "Shell",
        ".ps1": "PowerShell",
        ".md": "Markdown",
    }.get(ext, "Other")


def functional_category(rel: str) -> str:
    p = rel.replace("\\", "/").lower()
    if p.startswith("docs/") or (p.endswith(".md") and not p.startswith("diagram-lab/")):
        return "H_documentation"
    if "/benchmark-results/" in p or p.startswith("diagram-lab/benchmark-results/"):
        return "I_artifacts"
    if "diagram-lab/fixtures/" in p or p.startswith("examples/") or p.startswith("boardfiles/"):
        return "I_fixtures_examples"
    if p.startswith("schemas/"):
        return "I_fixtures_examples"

    base = Path(p).name
    if base.endswith("selfcheck.ts") or "selfcheck" in base and p.startswith("diagram-lab/src/core/"):
        return "D_tests_selfchecks"
    if re.search(r"selfcheck", base) and p.startswith("diagram-lab/src/core/"):
        return "D_tests_selfchecks"

    if p.startswith("backend/tests/"):
        return "D_tests_selfchecks"

    if p.startswith("diagram-lab/src/bench/"):
        if "correctness" in base or "recipecorrectness" in base:
            return "D_tests_selfchecks"
        return "F_benchmark_infra"

    if p.startswith("diagram-lab/scripts/"):
        name = base
        if any(
            tok in name
            for tok in (
                "browser",
                "pointer-verify",
                "keyboard-verify",
                "trace-attribution",
                "select-all",
            )
        ):
            return "E_browser_verify"
        if name.startswith("d5d0opt") or name.startswith("opt") or "bench" in name or "verify" in name:
            return "F_benchmark_infra"
        if name in ("verify-bpsk2-full-ref.ts",):
            return "D_tests_selfchecks"
        return "G_build_util"

    if p.startswith("diagram-lab/src/core/"):
        if re.search(r"(selfcheck|acceptance)", base, re.I):
            return "D_tests_selfchecks"
        return "A_diagram_lab_production"

    if p.startswith("diagram-lab/src/view/") or (
        p.startswith("diagram-lab/src/") and not p.startswith("diagram-lab/src/bench/")
    ):
        return "A_diagram_lab_production"

    if p.startswith("frontend/"):
        if p.endswith(".md") or "readme" in base:
            return "H_documentation"
        return "B_studio_frontend"

    if p.startswith("backend/app/"):
        return "C_backend"

    if p.startswith("backend/") or p.startswith("packaging/"):
        return "G_build_util"

    if p.endswith(".json") and "fixture" in p:
        return "I_fixtures_examples"

    return "G_build_util"


def vue_sections(text: str) -> dict[str, int]:
    sections = {"script": 0, "template": 0, "style": 0}
    current = None
    for line in text.splitlines():
        m = re.match(r"^\s*<(script|template|style)\b", line, re.I)
        if m:
            current = m.group(1).lower()
            continue
        if re.match(r"^\s*</(script|template|style)\s*>", line, re.I):
            current = None
            continue
        if current and line.strip():
            sections[current] += 1
    return sections


def walk_worktree(root: Path) -> list[tuple[str, Path]]:
    out: list[tuple[str, Path]] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIR_PARTS]
        for fn in filenames:
            full = Path(dirpath) / fn
            try:
                rel = full.relative_to(root).as_posix()
            except ValueError:
                continue
            if should_skip_path(rel):
                continue
            ext = full.suffix.lower()
            if ext not in SOURCE_EXTS:
                continue
            if ext == ".json" and not (
                rel.startswith("diagram-lab/fixtures/")
                or rel.startswith("schemas/")
                or rel.startswith("examples/")
            ):
                continue
            out.append((rel, full))
    return out


def git_head() -> str:
    return subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=REPO, text=True).strip()


def git_ls_tree(commit: str) -> list[str]:
    ref = commit if commit != "HEAD" else "HEAD"
    out = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", ref], cwd=REPO, text=True)
    return [ln for ln in out.splitlines() if ln]


def git_show_file(commit: str, rel: str) -> str | None:
    ref = commit if commit != "HEAD" else "HEAD"
    try:
        return subprocess.check_output(["git", "show", f"{ref}:{rel}"], cwd=REPO, text=True, errors="replace")
    except subprocess.CalledProcessError:
        return None


def aggregate_files(file_list: list[tuple[str, str]], vue_detail: bool) -> dict:
    by_lang: dict[str, LineStats] = defaultdict(LineStats)
    by_func: dict[str, LineStats] = defaultdict(LineStats)
    vue_script = 0
    vue_template = 0
    vue_style = 0
    per_file: list[tuple[str, int, str]] = []

    for rel, content in file_list:
        ext = Path(rel).suffix.lower()
        if ext not in SOURCE_EXTS:
            continue
        if ext == ".json" and not (
            rel.startswith("diagram-lab/fixtures/")
            or rel.startswith("schemas/")
            or rel.startswith("examples/")
        ):
            continue

        physical, blank, comment, code = count_content(content, ext)
        lang = lang_for_ext(ext)
        func = functional_category(rel)

        for bucket in (by_lang[lang], by_func[func]):
            bucket.files += 1
            bucket.physical += physical
            bucket.blank += blank
            bucket.comment += comment
            bucket.code += code

        if ext == ".vue" and vue_detail:
            sec = vue_sections(content)
            vue_script += sec["script"]
            vue_template += sec["template"]
            vue_style += sec["style"]

        if func == "A_diagram_lab_production" and ext in {".ts", ".vue", ".tsx"}:
            per_file.append((rel, code, func))

    per_file.sort(key=lambda x: -x[1])
    return {
        "by_lang": {k: vars(v) for k, v in sorted(by_lang.items())},
        "by_func": {k: vars(v) for k, v in sorted(by_func.items())},
        "vue_sections_nonblank": {"script": vue_script, "template": vue_template, "style": vue_style},
        "top_production": per_file[:20],
    }


def load_worktree() -> list[tuple[str, str]]:
    out = []
    for rel, path in walk_worktree(REPO):
        try:
            out.append((rel, path.read_text(encoding="utf-8", errors="replace")))
        except OSError:
            continue
    return out


def load_commit(commit: str) -> list[tuple[str, str]]:
    out = []
    for rel in git_ls_tree(commit):
        if should_skip_path(rel):
            continue
        ext = Path(rel).suffix.lower()
        if ext not in SOURCE_EXTS:
            if not (
                ext == ".json"
                and (
                    rel.startswith("diagram-lab/fixtures/")
                    or rel.startswith("schemas/")
                    or rel.startswith("examples/")
                )
            ):
                continue
        content = git_show_file(commit, rel)
        if content is not None:
            out.append((rel, content))
    return out


def doc_word_count(file_list: list[tuple[str, str]]) -> int:
    words = 0
    for rel, content in file_list:
        if rel.replace("\\", "/").startswith("docs/") or rel.endswith(".md"):
            words += len(content.split())
    return words


def sum_code(by_func: dict) -> int:
    return (
        by_func.get("A_diagram_lab_production", {}).get("code", 0)
        + by_func.get("B_studio_frontend", {}).get("code", 0)
        + by_func.get("C_backend", {}).get("code", 0)
    )


def engineering_code(by_func: dict) -> int:
    return sum(v.get("code", 0) for k, v in by_func.items() if not k.startswith(("H_", "I_")))


def engineering_lang_code(by_lang: dict) -> int:
    """Code SLOC by language, excluding Markdown documentation."""
    return sum(v.get("code", 0) for k, v in by_lang.items() if k != "Markdown")


def main() -> None:
    parser = argparse.ArgumentParser(description="HDL-Maker source code inventory")
    parser.add_argument("--json", type=Path, help="Optional path to write JSON report")
    args = parser.parse_args()

    status = subprocess.check_output(["git", "status", "--porcelain"], cwd=REPO, text=True)
    wt_files = load_worktree()
    wt_agg = aggregate_files(wt_files, vue_detail=True)

    diagram_stage = {"physical": 0, "code_sloc": 0}
    for rel, content in wt_files:
        if rel.endswith("diagram-lab/src/view/DiagramStage.vue"):
            physical, _b, _c, code = count_content(content, ".vue")
            diagram_stage = {"physical": physical, "code_sloc": code}

    hist: dict[str, dict] = {}
    for commit, label in CHECKPOINTS:
        fl = load_commit(commit)
        agg = aggregate_files(fl, vue_detail=False)
        hist[commit[:7] if len(commit) > 7 and commit != "HEAD" else commit] = {
            "label": label,
            "full_ref": commit if commit == "HEAD" else commit,
            "engineering_sloc": engineering_code(agg["by_func"]),
            "production_sloc": sum_code(agg["by_func"]),
            "diagram_lab_production": agg["by_func"].get("A_diagram_lab_production", {}).get("code", 0),
            "vue_files": sum(1 for r, _ in fl if r.endswith(".vue")),
        }

    by_func = wt_agg["by_func"]
    by_lang = wt_agg["by_lang"]
    prod_sloc = sum_code(by_func)
    eng_sloc = engineering_code(by_func)
    d_sloc = by_func.get("D_tests_selfchecks", {}).get("code", 0)
    e_sloc = by_func.get("E_browser_verify", {}).get("code", 0)
    f_sloc = by_func.get("F_benchmark_infra", {}).get("code", 0)
    infra_def = d_sloc + e_sloc + f_sloc
    h_words = doc_word_count(wt_files)

    report = {
        "measured_at": datetime.now(timezone.utc).isoformat(),
        "baseline_checkpoint": "fb993362465b69f219759b194bc9f7d4b0c5bdc8",
        "git": {
            "head": git_head(),
            "branch": subprocess.check_output(["git", "branch", "--show-current"], cwd=REPO, text=True).strip(),
            "uncommitted_summary": [ln for ln in status.splitlines() if ln.strip()],
        },
        "totals": {
            "production_sloc": prod_sloc,
            "engineering_sloc_ag": eng_sloc,
            "tests_browser_benchmark_sloc": infra_def,
            "documentation_words": h_words,
            "engineering_lang_code_excl_markdown": engineering_lang_code(by_lang),
            "fixtures_code_sloc": by_func.get("I_fixtures_examples", {}).get("code", 0),
        },
        "reconciliation": {
            "functional_ag_equals_prod_plus_nonprod": eng_sloc
            == prod_sloc
            + by_func.get("D_tests_selfchecks", {}).get("code", 0)
            + e_sloc
            + f_sloc
            + by_func.get("G_build_util", {}).get("code", 0),
            "lang_engineering_equals_ag_plus_fixtures": engineering_lang_code(by_lang)
            == eng_sloc + by_func.get("I_fixtures_examples", {}).get("code", 0),
        },
        "working_tree": wt_agg,
        "diagram_stage_vue": diagram_stage,
        "vue_sfc_all_files": by_lang.get("Vue SFC", {}),
        "historical_checkpoints": hist,
    }

    text = json.dumps(report, indent=2)
    if args.json:
        args.json.write_text(text, encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()