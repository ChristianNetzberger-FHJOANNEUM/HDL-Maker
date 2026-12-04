#!/usr/bin/env python3
"""Smoke-test that Quarto accepts fontsize + grid body-width (Fix6 YAML workflow)."""

from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent


def resolve_quarto() -> str:
    env = __import__("os").environ.get("QUARTO_BIN")
    if env and Path(env).exists():
        return env
    default = Path.home() / "AppData/Local/Programs/Quarto/bin/quarto.cmd"
    if default.exists():
        return str(default)
    return "quarto"


def main() -> None:
    quarto_cmd = resolve_quarto()
    qmd = """---
title: PLD layout YAML smoke
format:
  html:
    fontsize: 17px
    grid:
      body-width: 1100px
execute:
  enabled: false
---

# Test

Body text.
"""
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "layout-smoke.qmd"
        path.write_text(qmd, encoding="utf-8")
        proc = subprocess.run(
            [quarto_cmd, "render", str(path)],
            cwd=tmp,
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            print(proc.stderr or proc.stdout, file=sys.stderr)
            raise SystemExit(proc.returncode)
        out = Path(tmp) / "layout-smoke.html"
        if not out.is_file():
            raise SystemExit(f"expected output: {out}")
        html = out.read_text(encoding="utf-8", errors="replace")
        if len(html) < 500:
            raise SystemExit("rendered HTML unexpectedly small")
    print("OK: Quarto accepts fontsize + grid body-width YAML snippet (render succeeded).")


if __name__ == "__main__":
    main()