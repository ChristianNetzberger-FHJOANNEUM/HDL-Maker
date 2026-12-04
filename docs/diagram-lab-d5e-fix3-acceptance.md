# D5e.1-Fix3 — Export completeness and embedded artwork

**Status:** Fix3 implementation + automated regression complete; **manual Fix3 artwork acceptance pending** (cannot be claimed until editor-authored reference exists). BPSK Fix2 **user-accepted**. D5e.1 **limited checkpoint** authorized separately — see [diagram-lab-d5e-1-closeout.md](diagram-lab-d5e-1-closeout.md).  
**Checkpoint:** PLD/git baseline `eb2695b` unchanged; **no commit** until user authorizes D5e.1 closeout.

## Fix2 user acceptance (recorded)

User visually accepted **D5e.1-Fix2** on BPSK sender and full-system exports:

- Multiline block captions and MathJax vertical centering
- Mixer and summation symbols; wires and arrowheads
- Decorative frames; colours and transparencies
- Standalone SVG, HTTP `<img>`, and Base64 `<img>` embedding (no broken glyphs / missing block text)

Evidence: `diagram-lab/export-artifacts/d5e-standalone-document.png`, `d5e-img-http.png`, `d5e-img-base64.png`, `d5e-full-standalone.png`, `d5e-visual-report.json` (`acceptance.passed: true` after Fix2).

**Not** claimed as passed without evidence: exhaustive manual text-offset sweeps and every viewport scale.

## Fix3 root causes addressed

| Gap | Root cause | Fix |
| --- | --- | --- |
| Freehand ink missing | `doc.strokes` in bounds only | `inkOutline.ts` + `data-layer="ink"` paths in `sheetSvgExport.ts` (perfect-freehand, same options as editor) |
| Child sheet export unclear | CLI always used `rootDocumentId` | `--document-id=<id>` on `d5e-export-sheet-svg.ts`; API already accepted any `doc` |
| Silent unsupported semantics | No export-side reporting | `collectSheetExportDiagnostics()` → `result.diagnostics` + CLI stderr |
| Artwork regression coverage | BPSK only | `d5eFix3ArtworkFixture` + `validateFix3ArtworkExport()` |

## Static vs interactive media (policy only)

| Content | Static SVG export | Future DLP2 viewer |
| --- | --- | --- |
| PNG / JPEG | Embedded bitmap (`data:`) | Image display |
| SVG artwork | Embedded vector (`data:image/svg+xml`) | Vector display |
| Matplotlib / plot SVG | Static graphic | Optional interactive plot |
| Video (MP4) | Poster frame (when implemented) | Player |
| Audio (MP3) | Visual placeholder | Player |
| Animated GIF/WebP | Static poster frame | Animation |
| Webcam | Captured snapshot | Optional live |
| Hierarchical block | Symbol on this sheet; child sheet separate export | Click-through navigation |

Static export must not drop content silently: missing assets → visible placeholder + diagnostic; unknown component implementations → warning.

## Acceptance matrix (F3)

| ID | Criterion | Automated | Visual evidence | User acceptance |
| --- | --- | --- | --- | --- |
| F3-01 | Embedded PNG | `validateFix3ArtworkExport`, selfcheck | `d5e-fix3-artwork-d5e.svg` | Pending |
| F3-02 | Embedded JPEG | same | same | Pending |
| F3-03 | Imported SVG plot | same | same | Pending |
| F3-04 | Matplotlib-like SVG | same | same | Pending |
| F3-05 | Repeated SVG artwork, no outer ID collisions | `findDuplicateSvgIds` in semantic validation | two plot instances | Pending |
| F3-06 | Geometry / aspect ratio | structural + fixture layout | PNG captures | Pending |
| F3-07 | Layer order / transparency | `sortedBlockIdsForPaint` + decorative frame in export | captures | Pending |
| F3-08 | Freehand strokes | ink layer checks | captures | Pending |
| F3-09 | Negative coordinates / bounds | `viewBox.x < 0` gate | SVG viewBox −82… | Pending |
| F3-10 | Manual text offsets | semantic display checks on fixture | captures | Pending |
| F3-11 | Child sheet export | selfcheck + CLI `--document-id` | `d5e-fix3-child-d5e.svg` | Pending |
| F3-12 | Standalone / HTTP / Base64 | `verify:d5e-visual` | `d5e-fix3-*.png` | Pending |
| F3-13 | Self-contained (no external href) | structural gate | — | Pass (automated) |
| F3-14 | Unsupported content diagnosed | `FutureMedia` + diagnostics API | CLI `[warning]` lines | Pass (automated) |
| F3-15 | BPSK regression | `verify:d5e`, visual BPSK path | existing BPSK PNGs | Pass (Fix2 accepted) |
| F3-16 | Editor + selfcheck regression | `npm run selfcheck`, visual editor shot | `d5e-editor-reference.png` | Pass (automated) |
| F3-17 | Media policy documented | this doc + architecture § | — | Pass |

## Commands

```bash
cd diagram-lab
npm run selfcheck
npm run verify:d5e
npm run verify:d5e-visual
```

## Manual inspection paths

| Artifact | Path |
| --- | --- |
| Fix3 SVG | `diagram-lab/export-artifacts/d5e-fix3-artwork-d5e.svg` |
| Fix3 child SVG | `diagram-lab/export-artifacts/d5e-fix3-child-d5e.svg` |
| Fix3 standalone PNG | `diagram-lab/export-artifacts/d5e-fix3-standalone.png` |
| Fix3 HTTP embed | `diagram-lab/export-artifacts/d5e-fix3-img-http.png` |
| Fix3 Base64 embed | `diagram-lab/export-artifacts/d5e-fix3-img-base64.png` |
| BPSK regression | `diagram-lab/export-artifacts/a2-bpsk-sender-d5e.svg`, `a2-bpsk-full-d5e.svg` |
| Fixture source | `diagram-lab/fixtures/d5e-fix3/artwork-completeness.diagram.json` |

## Remaining limitations

- Artwork is embedded via `<image href="data:…">`; nested SVG defs stay inside the data URL (browser-isolated), not inlined into the outer SVG DOM.
- Per-segment wire colour/dash still uses publication theme defaults.
- `interactive-media` and future AV types are **not** rendered; diagnostics only.
- Legacy document-only JSON not supported by CLI.
- `SymbolFace.vue` still not unified with `symbolFaceSvg.ts` (deferred).
- D5e.2 editor export action and D5e.3 PLD integration not started.