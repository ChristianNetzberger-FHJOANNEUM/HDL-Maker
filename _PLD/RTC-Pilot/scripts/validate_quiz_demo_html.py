#!/usr/bin/env python3
"""Structural validation for dist/quiz-demo.html (PLD0.4b-Fix1)."""
from __future__ import annotations

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML_PATH = ROOT / "dist" / "quiz-demo.html"
FIXTURE = ROOT.parent / "fixtures" / "quiz" / "pilot-three-types.json"

EXPECTED_QUIZ_IDS = {"pld-pilot-a", "pld-pilot-b"}
EXPECTED_SCRIPT_IDS = {"pld-pilot-quiz-a", "pld-pilot-quiz-b"}


class QuizDemoParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._pre_depth = 0
        self.quiz_elements: list[dict[str, str]] = []
        self.json_scripts: dict[str, str] = {}
        self.h2_titles: list[str] = []
        self._current_script_id: str | None = None
        self._script_buffer: list[str] = []

    @property
    def _in_pre(self) -> bool:
        return self._pre_depth > 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr = {k: (v or "") for k, v in attrs}
        if tag == "pre":
            self._pre_depth += 1
            return
        if self._in_pre:
            return
        if tag == "h2":
            self._capture_h2 = True
        if tag == "pld-ginko-quiz":
            self.quiz_elements.append(attr)
        if tag == "script" and attr.get("type") == "application/json":
            self._current_script_id = attr.get("id")
            self._script_buffer = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "pre" and self._pre_depth:
            self._pre_depth -= 1
        if tag == "script" and self._current_script_id and not self._in_pre:
            body = "".join(self._script_buffer).strip()
            if body:
                self.json_scripts[self._current_script_id] = body
            self._current_script_id = None
            self._script_buffer = []

    def handle_data(self, data: str) -> None:
        if self._current_script_id and not self._in_pre:
            self._script_buffer.append(data)
        if getattr(self, "_capture_h2", False) and data.strip():
            self.h2_titles.append(data.strip())
            self._capture_h2 = False


def count_escaped_quiz_literals(html: str) -> int:
    """Literal &lt;pld-ginko-quiz in document body (outside pre) — should be 0 live quizes in code only."""
    return len(re.findall(r"&lt;pld-ginko-quiz", html))


def main() -> int:
    if not HTML_PATH.is_file():
        print(f"MISSING: {HTML_PATH}")
        return 1

    text = HTML_PATH.read_text(encoding="utf-8", errors="replace")
    parser = QuizDemoParser()
    parser.feed(text)

    errors: list[str] = []

    if len(parser.quiz_elements) != 2:
        errors.append(f"expected 2 live <pld-ginko-quiz> elements, found {len(parser.quiz_elements)}")

    live_ids = {el.get("quiz-id", "") for el in parser.quiz_elements}
    if live_ids != EXPECTED_QUIZ_IDS:
        errors.append(f"quiz-id mismatch: {live_ids!r} != {EXPECTED_QUIZ_IDS!r}")

    for el in parser.quiz_elements:
        ref = el.get("questions-ref", "")
        if ref not in parser.json_scripts:
            errors.append(f"questions-ref {ref!r} has no matching application/json script")

    if set(parser.json_scripts) != EXPECTED_SCRIPT_IDS:
        errors.append(f"json script ids {set(parser.json_scripts)!r} != {EXPECTED_SCRIPT_IDS!r}")

    for sid, payload in parser.json_scripts.items():
        try:
            data = json.loads(payload)
        except json.JSONDecodeError as exc:
            errors.append(f"{sid}: invalid JSON: {exc}")
            continue
        if not isinstance(data, list) or not data:
            errors.append(f"{sid}: expected non-empty JSON array")

    if FIXTURE.is_file() and "pld-pilot-quiz-a" in parser.json_scripts:
        try:
            fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))
            pilot_a = json.loads(parser.json_scripts["pld-pilot-quiz-a"])
            if pilot_a != fixture:
                errors.append("pld-pilot-quiz-a content differs from pilot-three-types.json fixture")
        except json.JSONDecodeError:
            pass

    if 'data-anchor-id="pilot-quiz-a"' not in text and 'id="pilot-quiz-a"' not in text:
        errors.append('section "Pilot quiz A" missing (likely swallowed by a code fence)')
    if "pilot-quiz-b" not in text:
        errors.append('section "Pilot quiz B" missing from document')

    # Authoring example may contain one escaped copy in <pre>; pilot A must not be escaped only
    escaped = count_escaped_quiz_literals(text)
    if escaped > 2:
        errors.append(f"too many escaped <pld-ginko-quiz literals ({escaped})")

    if errors:
        for e in errors:
            print(f"FAIL: {e}")
        return 1

    print("OK: quiz-demo.html structure")
    print(f"  live pld-ginko-quiz: {len(parser.quiz_elements)}")
    print(f"  json scripts: {sorted(parser.json_scripts)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())