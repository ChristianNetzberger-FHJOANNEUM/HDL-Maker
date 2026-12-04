"""Extract grid-template-columns rules containing body-width calc from rendered HTML."""
import re
import sys
import urllib.parse
from pathlib import Path

html = Path(sys.argv[1]).read_text(encoding="utf-8", errors="ignore")
width = sys.argv[2] if len(sys.argv) > 2 else "1000"
needle = f"calc({width}px - 3rem)"

for link in re.finditer(r'href="data:text/css,([^"]+)"', html):
    css = urllib.parse.unquote(link.group(1))
    if needle not in css:
        continue
    for m in re.finditer(r"grid-template-columns:\s*([^;]+);", css):
        if needle in m.group(1):
            print("FOUND:")
            print(m.group(0)[:500])
            print("...")
    break
else:
    # inline style block
    for m in re.finditer(r"grid-template-columns:\s*([^;]+);", html):
        if needle in m.group(1):
            print("INLINE:", m.group(0)[:400])