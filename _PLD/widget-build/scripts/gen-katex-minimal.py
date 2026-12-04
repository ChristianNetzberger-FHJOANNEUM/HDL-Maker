"""Generate pld-katex-minimal.css: structural KaTeX rules + minimal WOFF2 fonts."""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
katex_css = (ROOT / "node_modules/katex/dist/katex.min.css").read_text("utf-8")
rules = re.sub(r"@font-face\{[^}]+\}", "", katex_css)

fonts = [
    ("KaTeX_Main", "KaTeX_Main-Regular.woff2", "400", "normal"),
    ("KaTeX_Math", "KaTeX_Math-Italic.woff2", "400", "italic"),
    ("KaTeX_Size1", "KaTeX_Size1-Regular.woff2", "400", "normal"),
    ("KaTeX_Size2", "KaTeX_Size2-Regular.woff2", "400", "normal"),
]
face_blocks = []
for fam, file, weight, style in fonts:
    face_blocks.append(
        "@font-face{"
        f"font-family:{fam};font-style:{style};font-weight:{weight};"
        f"src:url('katex/dist/fonts/{file}') format('woff2');font-display:swap;"
        "}"
    )

out = ROOT / "src/pld-katex-minimal.css"
out.write_text(
    "/* PLD quiz: KaTeX layout + minimal offline fonts (see scripts/gen-katex-minimal.py) */\n"
    + "\n".join(face_blocks)
    + "\n"
    + rules,
    encoding="utf-8",
)
print(f"wrote {out} ({out.stat().st_size} bytes)")