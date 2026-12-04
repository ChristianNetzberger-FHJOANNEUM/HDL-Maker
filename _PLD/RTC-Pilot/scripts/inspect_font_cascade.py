#!/usr/bin/env python3
"""Inspect font-size rules in rendered PLD HTML."""
import re
import sys
import urllib.parse
from pathlib import Path

html = Path(sys.argv[1]).read_text(encoding="utf-8", errors="ignore")
css_all = ""
for link in re.finditer(r'href="data:text/css,([^"]+)"', html):
    css_all += urllib.parse.unquote(link.group(1)) + "\n"
for tag in re.finditer(r"<style[^>]*>(.*?)</style>", html, re.DOTALL):
    css_all += tag.group(1) + "\n"

print("=== body rules with font-size ===")
for m in re.finditer(r"body[^{]*\{[^}]+\}", css_all):
    block = m.group(0)
    if "font-size" in block:
        print(block[:250], "\n---")

print("=== html rules with font-size ===")
for m in re.finditer(r"html[^{]*\{[^}]+\}", css_all):
    block = m.group(0)
    if "font-size" in block:
        print(block[:250], "\n---")

print("=== :root/html font-size rules ===")
for m in re.finditer(r"(?:html|:root)\s*\{[^}]+\}", css_all):
    block = m.group(0)
    if "font-size" in block:
        print(block[:300], "\n---")

print("=== p rules with px font-size (sample) ===")
count = 0
for m in re.finditer(r"p\{[^}]+\}", css_all):
    block = m.group(0)
    if "font-size" in block and count < 5:
        print(block[:200])
        count += 1