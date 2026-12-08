# UA1e.1c Fix 1 — Hierarchical Sheet View Memory

**Trigger:** Manual M-c6 **FAIL** (9/10 PASS).  
**Status:** Fix implemented; Gate **G31-11b** added.

---

## Root cause

`showLocation` restored viewport from `viewMemory` whenever an entry existed for `viewMemoryKeyForLocation(location)` (per `projectId` + `documentId`).

Selection restore required **`sameDocument && memory`**, where `sameDocument` meant `prior.documentId === next.documentId`.

### Failing user path

1. Parent sheet (document **A**): mixed selection → `rememberView()` stores refs under key **A**.
2. Descend into child implementation (document **B**): `rememberView()` saves parent first; `sameDocument` is false → selection cleared (expected).
3. Return to parent (**A**): `prior` is **B**, `next` is **A** → `sameDocument` is **false** even though `viewMemory.get(A)` still holds the original selection.
4. Branch took `clearCanonical()` instead of restoring **A**’s memory → **M-c6 FAIL**.

Viewport on step 3 already used `memory` without `sameDocument`, so only selection was wrong.

### Non-issues confirmed

- `rememberView()` runs before navigation and uses the **prior** location key — parent snapshot is written on step 2.
- `viewMemoryKeyForLocation` is per document id (not hierarchy path) — correct for parent vs child documents.
- `pruneForSheet` runs after restore — invalid refs still drop.

---

## Fix A — cross-document restore

Restore canonical selection whenever target `memory` exists — align with viewport:

```ts
if (memory) {
  universalSelection.setCanonical(memory.selection)
  universalSelection.pruneForSheet(sheet)
} else {
  universalSelection.clearCanonical()
}
```

Removed unused `priorDocumentId` / `sameDocument` gate.

## Fix B — double-click open (real UI)

Node clicks before `openInstance` shrank mixed selection to the opened block, so `rememberView()` on leave stored only one block. **Mitigation:** capture pre-click selection on first click when the block is openable; `stashViewMemoryForHierarchyOpen` before `showLocation(..., remember: false)` when stashing.

---

## Regression

- **G31-11b** — `viewMemoryHierarchyRoundTripProbe(blockId)`: mixed marquee → `openInstance` (descend) → `goParent` → selection signature unchanged.
- Gate 31 foundation fixture: `openAsDiagram` on block A so descend is valid.

Manual **M-c6** should be re-run on hierarchical navigation (breadcrumb / tree / open instance).