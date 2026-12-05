# DLP1 — Diagram Lab PLD publishing pilot (report)

**Status:** **Not accepted** (2026-12-04) — export visually incorrect; Quarto path validated.  
**PLD baseline (accepted):** `eb2695b` — **no DLP1 commit**.  
**Spec:** [diagram-lab-pld-publishing-pilot-1.md](../../docs/diagram-lab-pld-publishing-pilot-1.md)  
**Follow-on:** [diagram-lab-d5e-native-svg-export-architecture.md](../../docs/diagram-lab-d5e-native-svg-export-architecture.md)

## User verification result

Manual test of `dist/diagram-demo.html`:

| Area | Result |
| --- | --- |
| Figure numbering, caption, `@fig-bpsk-tx` cross-ref | **OK** |
| Diagram visual fidelity | **FAIL** |
| Responsive width / layout chrome | Not re-tested (export failure dominates) |

Observed defects (user): large dark-grey area, missing blocks, incomplete wires, partial math, right clipping, excess top whitespace.

## What worked (requirements trace)

| ID | Criterion | Result |
| --- | --- | --- |
| DLP1-04 | Caption + cross-reference | **Pass** |
| DLP1-09 | Workflow documented | **Pass** (superseded by failure analysis) |
| DLP1-10 | `render.ps1` | **Pass** (XML/embed gates — **insufficient** for diagram quality) |

All other DLP1 criteria **fail** until production SVG from D5e.

## Root cause summary (verified)

Full analysis: [diagram-lab-d5e-native-svg-export-architecture.md §2](../../docs/diagram-lab-d5e-native-svg-export-architecture.md).

1. **`foreignObject` in SVG displayed via `<img>`** (Quarto `embed-resources`) — Chromium does not render embedded HTML; **all Vue Flow blocks lost** in publication.
2. **CSS-dependent wires** — exported polylines lack inline `stroke`; standalone SVG shows `stroke: none` without `style.css`.
3. **Hybrid DOM export** — mismatched viewBox, viewport transforms, and layer split (FO vs `svg.world`) → clipping and whitespace even when FO paints.

**Quarto is not the root cause** — the artifact is unsuitable for `<img>` embedding.

### Evidence artifacts

| Artifact | Location |
| --- | --- |
| Faulty SVG | `_PLD/RTC-Pilot/diagrams/bpsk-sender.svg` |
| Quarto HTML | `_PLD/RTC-Pilot/dist/diagram-demo.html` |
| Pilot exporter | `diagram-lab/scripts/d5e-pilot-export-sheet-svg.ts` (**deprecated**) |
| Structure diagnostic | `_PLD/RTC-Pilot/scripts/dlp1_svg_diagnose.py` |
| Render comparison | `diagram-lab/scripts/dlp1-render-compare.ts` → `_PLD/RTC-Pilot/diagrams/dlp1-render-compare.json` |

## Strategic conclusion

PLD publication channel is **ready**. Diagram Lab **native D5e** export is the blocker — aligns with Diagram Lab as **primary** project.

## Re-open criteria

After **D5e.3** (production export + regenerate `bpsk-sender.svg` + visual acceptance), rerun DLP1 checklist with **visual** gates mandatory.

## Worktree note

Uncommitted DLP1 files remain in the working tree (`diagram-demo.qmd`, diagrams, pilot scripts, docs). Do not commit until D5e-based republication passes acceptance.