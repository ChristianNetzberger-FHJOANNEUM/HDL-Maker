# A2-P7b — Movable instance name labels

**Status:** **Closed / accepted** (28 Nov 2026). **Manual:** **N1–N8: 8/8 PASSED** (BPSK demonstrator 2 sender sheet). **Automated:** `npm run selfcheck` + `npm run check`.  
**Related:** [P7a port markers](diagram-lab-pilot-a2-p7a-port-marker-visibility.md), [BPSK demonstrator 2](diagram-lab-pilot-a2-bpsk-demonstrator.md), [canonical architecture policy](diagram-lab-canonical-architecture-policy.md).

---

## Motivation

Instance names were fixed to the default anchor (centre for plain boxes, top-left above symbol bounding boxes). Scientific diagrams need names such as „Mixer“ centred above circles without duplicating display text.

---

## Model

| Item | Location |
| --- | --- |
| Field | `Block.nameOffset?: Point` |
| Helpers | `setNameOffset` in `edit.ts` (mirrors P3a `setDisplayTextOffset`) |

**Anchors (default when field omitted):**

| Block kind | Default anchor |
| --- | --- |
| Symbol / SymbolFace instance (`.block.symbol`) | Top-left of bbox, 16px above (`left: 0`, `top: -16px`) |
| Plain rectangle | Block centre |

Offsets are in diagram units, added via CSS `transform`. Block move translates name with the block; resize keeps stored offset (anchor rule unchanged).

---

## Interaction

- Drag: selected, unlocked block — pointer down on instance name (dashed outline).
- Inspector: **Name offset X/Y**, **Reset name position** (below **Show instance name**).
- **Show instance name**, inspector **Name** rename, lock policy (P6d) unchanged.
- Independent of `displayTextOffset`.

---

## Files

- `document.ts`, `edit.ts`, `style.css`
- `BlockNode.vue`, `DiagramStage.vue`
- `selfcheck.ts` — P7b block

---

## Manual acceptance (N1–N8)

| ID | Step | Pass? |
| --- | --- | --- |
| N1 | Place circle mixer; drag name above centre. | ✓ |
| N2 | Numeric offsets + Reset name position. | ✓ |
| N3 | Name above circle, display text inside — independent. | ✓ |
| N4 | Move block; resize — relative name position stable. | ✓ |
| N5 | Toggle show name; rename in inspector. | ✓ |
| N6 | Duplicate / copy-paste / Shift+duplicate — offsets kept. | ✓ |
| N7 | Undo/redo; save/reload. | ✓ |
| N8 | Ports, wires, lock, selection — no regression. | ✓ | |

---

## Out of scope

Separate annotation type, per-name typography, unified text architecture refactor.

**Next:** Complete [BPSK demonstrator 2](diagram-lab-pilot-a2-bpsk-demonstrator-2.md) (channel + RX).