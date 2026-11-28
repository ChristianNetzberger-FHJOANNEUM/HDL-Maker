# Diagram-Lab — canonical architecture policy (pilot phase)

**Status:** **Accepted** (28 Nov 2026).  
**Scope:** Diagram-Lab only (not HDL-Maker legacy HDL Designer file formats).  
**Related:** [P6c-Fix1](diagram-lab-p6c-fix1-general-shape-bounds.md), [symbol geometry ADR](adr-symbol-geometry-and-port-guides.md), [geometry/style ADR](adr-diagram-geometry-routing-style.md), [handoff](status-handoff-2026-11-26-d5d.md).

---

## 1. Context

Diagram-Lab is in **development and pilot** use. We optimise for **clear data models and one implementation path**, not for preserving every historical development artifact.

When a public, stable document interchange format exists, backward compatibility may become mandatory. **Until then**, this policy governs refactors.

---

## 2. Principles

| # | Principle |
| --- | --- |
| P1 | **One canonical representation** per fact (geometry, style, connectivity). |
| P2 | **No parallel old/new code paths** introduced only to keep obsolete behaviour alive. |
| P3 | **No compatibility shims** for superseded pilot implementations (no silent dual renderers, no revision-coexistence machinery). |
| P4 | **Remove historical special cases** once a cleaner source-of-truth exists (catalog, schema, shared helper). |
| P5 | **Shared functions** over duplicated logic (fit, paint, edit). |
| P6 | **Functional stability** via regression tests — abandoning *format* compatibility does not mean abandoning *accepted features* (e.g. P5d generic circle, S5b.2 connectivity). |
| P7 | **Do not auto-delete user files**; obsolete dev fixtures may be recreated manually. |

---

## 3. Canonical geometry model

| Concept | Source of truth | Derived UI |
| --- | --- | --- |
| **Block geometry** | `Block.x/y/width/height` | Selection outline, resize handles, Vue Flow node |
| **Artwork** | `SymbolDefinition.shapes[]` (+ instance scale via `fitSymbolShapes`) | `SymbolFace` |
| **Hit testing** | Block bounds + symbol-hit (today) | Future tightening optional |
| **Port geometry** | `Port` side/t or guided `u`; guides on definition | `portAnchor`, radial leads |

**Rule:** Whether a block has ports must **not** implicitly change artwork layout. Intentional inset or full-bleed is expressed in **symbol geometry** (or future explicit metadata), not `ports.length > 0` renderer branches.

**Known debt (documented, not expanded in Fix1):** `flushBody` in `BlockNode.vue` still stretches a single inset rect when `ports.length > 0` because many **non-General** builtins still use `rect()` insets. Remove when those catalogs are normalized.

---

## 4. What this policy does *not* mean

- No requirement to support pre-standard Diagram-Lab JSON from arbitrary old commits.
- No mandate to migrate every historical test sheet automatically.
- **No** change to HDL Designer / HDL-Maker legacy formats outside Diagram-Lab.

---

## 5. Application log

| Slice | Action |
| --- | --- |
| **P6c-Fix1** | Correct General primitive catalog geometry to full-bleed; constant `rx` with SVG clamp; no legacy coexistence path. |
| **Future catalog hygiene** | Align Signal/Logic/Flowchart inset rects → then delete `flushBody`. |
| **P5d generic circle** | Frozen geometry — regression-guarded, not “simplified away”. |

---

## 6. Revision metadata

`SymbolDefinition.revision` remains useful for **library publish** and editor diff, not for maintaining multiple concurrent artwork generations of the same builtin id in one document during pilot.