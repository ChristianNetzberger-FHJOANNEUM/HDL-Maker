# D5e.1 export artifacts

Regenerate:

```bash
cd diagram-lab
npx tsx scripts/d5e-export-sheet-svg.ts ../docs/examples/a2-bpsk-demonstrator-2-sender.diagram.json export-artifacts/a2-bpsk-sender-d5e.svg
npx tsx scripts/d5e-export-sheet-svg.ts ../docs/examples/a2-bpsk-demonstrator-2-full.diagram.json export-artifacts/a2-bpsk-full-d5e.svg
npm run verify:d5e
npm run verify:d5e-visual
```

Visual comparison:

1. Open `a2-bpsk-sender-d5e.svg` in the browser (or `d5e-standalone-document.png`).
2. Compare `d5e-img-http.png` (local HTTP `<img width="900">`) with `d5e-img-base64.png` (base64 `<img>` — Quarto path).
3. Compare both with `d5e-editor-reference.png`.
4. Full diagram: `a2-bpsk-full-d5e.svg` / `d5e-full-standalone.png`.
5. Fix3 artwork: `d5e-fix3-artwork-d5e.svg` / `d5e-fix3-standalone.png` / `d5e-fix3-img-http.png` / `d5e-fix3-img-base64.png` (see [diagram-lab-d5e-fix3-acceptance.md](../../docs/diagram-lab-d5e-fix3-acceptance.md)).

`npm run verify:d5e-visual` must report `acceptance.passed: true` in `d5e-visual-report.json`. Screenshot capture alone is **not** a pass.

**Do not** use pre–Fix1 export PNGs as regression baselines; they capture known defects.