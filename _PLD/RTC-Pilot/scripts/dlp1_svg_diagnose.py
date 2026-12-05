#!/usr/bin/env python3
"""DLP1 failure diagnostics — structure of export SVG vs Quarto embed."""
from __future__ import annotations

import base64
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
SVG_PATH = PROJECT / "diagrams" / "bpsk-sender.svg"
HTML_PATH = PROJECT / "dist" / "diagram-demo.html"
NS = {"svg": "http://www.w3.org/2000/svg"}


def parse_svg(text: str) -> ET.Element:
    if text.startswith("<?xml"):
        text = text.split("?>", 1)[-1].lstrip()
    return ET.fromstring(text)


def main() -> None:
    if not SVG_PATH.is_file():
        raise SystemExit(f"Missing {SVG_PATH}")
    raw = SVG_PATH.read_text(encoding="utf-8")
    root = parse_svg(raw)
    fo = len(list(root.iter(f"{{{NS['svg']}}}foreignObject")))
    wires = root.find(".//svg:g[@data-layer='wires']", NS)
    blocks = root.find(".//svg:g[@data-layer='blocks']", NS)
    polylines = len(root.findall(".//svg:polyline", NS))
    wire_class = len(re.findall(r'class="wire"', raw))
    hit_class = len(re.findall(r'class="hit"', raw))
    sym_nodes = len(re.findall(r'class="symbol-node"', raw))
    print(f"file: {SVG_PATH.name}")
    print(f"  viewBox: {root.get('viewBox')}")
    print(f"  size: {root.get('width')} x {root.get('height')}")
    print(f"  foreignObject: {fo}")
    print(f"  polyline total: {polylines} (wire={wire_class}, hit={hit_class})")
    print(f"  symbol-node in file: {sym_nodes}")
    print(f"  wires layer transform: {wires.get('transform') if wires is not None else 'missing'}")
    print(f"  blocks layer children: {len(list(blocks)) if blocks is not None else 0}")
    print(f"  mathjax fragments (data-mml-node): {raw.count('data-mml-node')}")

    if HTML_PATH.is_file():
        html = HTML_PATH.read_text(encoding="utf-8")
        payloads = re.findall(r'src="data:image/svg\+xml;base64,([^"]+)"', html)
        print(f"\nhtml: {HTML_PATH.name}")
        print(f"  embedded img/svg payloads: {len(payloads)}")
        for i, b64 in enumerate(payloads, 1):
            dec = base64.b64decode(b64)
            print(f"  payload #{i}: {len(dec)} bytes, foreignObject={b'foreignObject' in dec}")
    else:
        print(f"\n(no {HTML_PATH})")


if __name__ == "__main__":
    main()