# A2-P7a — Global port marker visibility

**Status:** **Closed / accepted** (28 Nov 2026). **Manual:** **V1–V10: 10/10 PASSED** (BPSK demonstrator 2 sender sheet). **Automated:** `npm run selfcheck` + `npm run check` green. **Impl:** commit `006405b`; **acceptance checkpoint:** see close-out commit message `P7a/P7b accepted and BPSK transmitter reference preserved`.  
**Related:** [P6 close-out](diagram-lab-pilot-a2-p6-decorative-graphics.md), [BPSK demonstrator 2](diagram-lab-pilot-a2-bpsk-demonstrator.md), [canonical architecture policy](diagram-lab-canonical-architecture-policy.md).  
**Exception:** Allowed during BPSK-2-driven feature freeze — presentation only, no net or geometry changes.

---

## Motivation

Permanently visible filled port markers clutter scientific block diagrams. **P7a** adds a diagram-level policy to hide marker **artwork** while keeping port hit targets, radial leads, junctions, wires, arrowheads and port labels unchanged.

---

## Model and API

| Item | Location |
| --- | --- |
| Property | `DiagramPresentation.portMarkerVisibility` |
| Values | `always` (default), `interactive`, `hidden` |
| Helpers | `diagram-lab/src/core/portMarkerVisibility.ts` |

Serialization: `always` omits the field (legacy sheets unchanged). Changes use `EditSession` and appear in undo/redo.

---

## Visibility policy

| Mode | Marker paints when… |
| --- | --- |
| **Always** | Always (prior behaviour). |
| **Interactive** | Block is selected, **or** port is selected/hovered/snap target, **or** wire/port tool active, wire draft, or port border drag. During wiring interaction, **all** markers show. |
| **Hidden** | Port is selected/hovered/snap target, **or** port border drag — **not** whole-block selection alone. Wire/port tool does **not** reveal all markers (only snap/hover/selection/direct drag). |

Logic: `shouldShowPortMarker(ctx)` in `portMarkerVisibility.ts`.

---

## Rendering vs interaction

| Element | P7a |
| --- | --- |
| Plain-block `.port::after` fill | `mark-hidden` → `opacity: 0` on `::after` only |
| Symbol `.sym-pin-mark` | `mark-hidden` class |
| `.sym-pin-hit`, `.port` button size | Unchanged |
| Radial leads (`SymbolFace` lines) | Unchanged |
| Junctions, vertex handles, free endpoints | Unchanged |

Inspector: **Properties** (empty selection) → **Port marker visibility**, below diagram arrow default.

---

## Files touched

- `src/core/portMarkerVisibility.ts` (new)
- `src/core/document.ts` — `portMarkerVisibility` on `DiagramPresentation`
- `src/core/selfcheck.ts` — P7a block
- `src/style.css` — `.mark-hidden`
- `src/view/DiagramStage.vue` — policy, inspector, `visiblePortMarkIds`, hover snap
- `src/view/BlockNode.vue` — plain ports + hover emit
- `src/view/SymbolFace.vue` — pin marks

---

## Manual acceptance (V1–V10)

| ID | Step | Pass? |
| --- | --- | --- |
| V1 | **Always** — filled markers on all ports (default / after **New**). | ✓ |
| V2 | **Interactive** — markers hidden on unselected blocks at rest. | ✓ |
| V3 | **Interactive** — select block → all its markers; hover port → marker; wire tool → all markers while routing. | ✓ |
| V4 | **Hidden** — clean sheet at rest; markers only on hover/selected port/snap while wiring. | ✓ |
| V5 | Wire tool: complete new wire to guided + plain ports. | ✓ |
| V6 | Snap & connect free endpoint to port (hidden/interactive). | ✓ |
| V7 | Generic circle: radial leads visible with markers hidden. | ✓ |
| V8 | Junctions, arrowheads, wire/port labels unchanged. | ✓ |
| V9 | Change mode → **Undo** → prior mode. | ✓ |
| V10 | Save → reload → mode preserved. | ✓ |

---

## Out of scope (this package)

Per-block overrides, marker colour/size/shape, opacity-as-hide, P5e, SVG export changes.

---

## Next

**Closed.** Continue [BPSK demonstrator 2](diagram-lab-pilot-a2-bpsk-demonstrator-2.md) full system.