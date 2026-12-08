# Diagram-Lab — Universal Selection & Appearance (Architecture Review)

**Status:** Analysis and planning only (2026-12-06). **Implementation preflight:** [UA1e.1 universal selection architecture preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (2026-12-07) — IST inventory, SOLL, variants, slices. **No UA1e implementation** without slice freigabe.  
**Triggers:** UA1c.3b.1 Fix1 Nachabnahme; user observation „2 strokes selected“ without appearance controls; Architecture First + UA1e direction.

**Related:**

- [diagram-lab-ua1c.3b-architecture-preflight.md](diagram-lab-ua1c.3b-architecture-preflight.md) (Variante B, slices 3b.1–3b.6)
- [diagram-lab-mixed-selection-architecture.md](diagram-lab-mixed-selection-architecture.md) (S1/S2 investigation; block/wire focus)
- [diagram-lab-ua1c.3b.1-fix1-locked-selection-ist.md](diagram-lab-ua1c.3b.1-fix1-locked-selection-ist.md)
- [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) (§2.8 explicit IDs; §3.1.1 trust)
- [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) (per-type capabilities)
- [diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md) (future design-mode interaction with filtered visibility — no UA1e.1 scope)
- [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md)

---

## 0. UA1e target principles (US-01 … US-12)

Documented target architecture — **not implemented** in UA1c.3b.1. Selection domains remain **temporary** until UA1e.

| ID | Principle |
| --- | --- |
| **US-01** | **Universal selection** with typed object references (blocks, graphic paths, strokes, later text/images). |
| **US-02** | **One modifier semantics** for click, marquee, Shift, Alt across kinds (`explicitLockedSelectionRequested`). |
| **US-03** | **Selection** (what is highlighted) is independent of **capabilities** (what can be edited in the inspector). |
| **US-04** | **Operation permissions** per command and kind (move/delete vs appearance/copy) — not implied by selection alone. |
| **US-05** | **Shared lock eligibility** for selection; Alt lifts **selection** restriction on locked objects, **not** geometry lock. |
| **US-06** | **Object appearance adapters** per kind; **selection appearance adapter** = capability **intersection** across selected refs. |
| **US-07** | **No combinatorial inspectors** — one shell + shared controls; hide sections when capability missing. |
| **US-08** | **Atomic batch transacts** — one history step per committed appearance batch across N objects (3b.1 pattern). |
| **US-09** | Distinguish **same-named** fields with different semantics (e.g. line width vs brush size) in cross-type UI. |
| **US-10** | **Selection ≠ object group ≠ functional hierarchy** — graphic group must not silently rewire HDL nets. |
| **US-11** | Move/copy/duplicate/group respect **transformation closure** on wires and functional links where applicable. |
| **US-12** | Command API uses **explicit IDs**, not view-local `selectionDomain` (vision §2.8). |

**Roadmap (2026-12-06, binding order):**

1. **UA1c.3b.3** — Multi-path marker appearance  
2. **UA1c.3b.4** — Multi-stroke appearance  
3. **UA1c.3b.5** — Block appearance migration (shared panel + gesture host)  
4. **UA1c.3b.6** — Multi-block appearance  
5. **Konsolidierter Appearance-Abschluss** — Stabilität / Regression across slices 3b.1–3b.6  
6. **UA1e.1** — Universal selection (typed multi-set, modifier policy, inspector routing)  
7. **UA1d** — Text objects and text editing **on top of** UA1e.1 (no fourth parallel selection domain)  
8. **UA1e.2** — Persistent object groups  

**Drawing appearance presets** (UA1c.4) remain a **separate** product decision; they are **not** prerequisite for UA1e.1.

Implementation of appearance slices **3b.3–3b.6** stays on **temporary per-kind selection domains** (**Variant A** appearance path). UA1e.1 consolidates selection **after** the appearance chapter closes.

---

## 1. Repository answers (A–D)

### A. Fehlende Multi-Stroke-Appearance — nur UA1c.3b.4?

**Yes.** By design today, not a Fix1 regression.

Evidence:

```2110:2114:diagram-lab/src/view/DiagramStage.vue
const appearanceStroke = computed(() => {
  if (selected.value.size > 0 || hasGraphicPathSelection.value || selectedStrokeIds.value.size !== 1) return null
  const id = [...selectedStrokeIds.value][0]!
  return doc.value.strokes.find((item) => item.id === id) ?? null
})
```

```10123:10132:diagram-lab/src/view/DiagramStage.vue
        <StrokeAppearancePanel
          v-if="appearanceStroke"
          :stroke="appearanceStroke"
          ...
```

- `strokeInspector` is shown for **N≥1** strokes (count + lock).
- `StrokeAppearancePanel` is gated on **`appearanceStroke`**, which requires **exactly one** stroke and no block/path selection.
- There is **no** `core/appearance/stroke*` aggregator (unlike `graphicPathLineAppearance.ts` for paths).
- [UA1c.3b preflight §10](diagram-lab-ua1c.3b-architecture-preflight.md) schedules **slice 3b.4** — multi stroke — parallel to 3b.1.

Multi-stroke **selection** (marquee, lock mixed, Alt+locked after Fix1) is UA1b.4 + Fix1 scope; multi-stroke **appearance** is explicitly **out of scope** for 3b.1 / Fix1.

### B. Keine objektartenübergreifende Selektion — nur Selection Domains?

**Yes** for blocks vs graphic paths vs strokes. **Additional** mutual exclusion exists for HDL/wire sub-selection (ports, segments) — UA1e scope is broader than the mixed-selection doc’s block/wire focus.

Mechanism:

| Action | Clears |
| --- | --- |
| `focusGraphicPathSelection` | blocks (`selected`), strokes, port/segment |
| `focusStrokeSelection` | blocks, graphic paths, port/segment |
| Block `onNodeClick` / marquee (blocks domain) | strokes, graphic paths, port/segment |
| `selectionDomain` | `'blocks' \| 'graphicPaths' \| 'strokes'` — marquee branch follows **one** domain |

Cross-type selection is **not** a missing feature in 3b.1; it is deferred to **UA1e** ([3b preflight §13](diagram-lab-ua1c.3b-architecture-preflight.md), [ua1c preflight](diagram-lab-ua1c-architecture-preflight.md)).

### C. Zusätzliche Selektions- oder Inspector-Regressionen?

**None identified** relative to documented scope for Fix1 / 3b.1:

| Observation | Classification |
| --- | --- |
| 2 strokes selected, no colour/opacity/brush UI | **Expected** until 3b.4 |
| Cannot select stroke + path together | **Expected** until UA1e |
| Multi-path appearance after pointer multi-select | **In scope 3b.1** — covered by Gate 22 + Fix1 |
| Lock checkbox with mixed lock state on N strokes | **By design** (`strokeLockMixed`) — same pattern as paths |

If manual F1-5 / M3b1-9 (open+closed) remain unconfirmed, that is **acceptance evidence**, not a new code defect class.

### D. Lock-Eligibility konsistent (Blocks / GraphicPaths / Strokes)?

**Mostly yes after Fix1** for **marquee** and **graphic path / stroke pointer** click:

| Mechanism | Blocks | GraphicPaths | Strokes |
| --- | --- | --- | --- |
| `explicitLockedSelectionRequested` / `includeObjectInMarqueeSelection` | Marquee | Marquee | Marquee |
| Alt+marquee includes locked | Yes | Yes | Yes |
| Normal marquee excludes locked | Yes | Yes | Yes |
| Alt+Shift+click toggle locked in multi | Paths + strokes | Paths + strokes | Paths + strokes |
| Alt+click locked (replace selection) | Block context / alt pick on empty canvas (blocks domain) | Yes | Yes |

**Residual asymmetry (documented, not Fix1 defects):**

- Block **click** multi-selection uses group expansion; block **Alt+context** still collapses to one block (`applyBlockContextSelection`).
- Block **move** skips locked in drag origin map (same idea as `unlockedGraphicPathIds`).
- Locked **block** Alt+click on pane (blocks domain) still selects single locked block — intentional partial parity with path Alt+click.

Lock **operations** (move/delete/nudge) remain filtered per kind; lock **selection** uses shared policy helpers in `interactionPolicy.ts`.

---

## 2. Drei Konzepte (Selection · Group · Functional hierarchy)

| Concept | Meaning | Persistence | HDL impact |
| --- | --- | --- | --- |
| **Selection** | Temporary set of object refs the user is about to operate on | Session/UI | None by itself |
| **Object group** (`BlockGroup` today) | Persistent graphical/organisational membership | Document | **Must not** silently rewire nets |
| **Functional hierarchy** | Components, implementations, instances | Project + bindings | VHDL / net semantics |

**Invariants for UA1e:**

- Group move/copy must continue to use **transformation closure** for attached wires ([mixed-selection §2](diagram-lab-mixed-selection-architecture.md)).
- Decorative path/stroke grouping must not be confused with **block groups** until a unified `DiagramGroup` model is freigabe’d.
- Selection-driven appearance batch must not call `refreshAll` more than policy allows (3b-D7).

---

## 3. Repository inventory (selection stack)

### 3.1 State & domain

| Artifact | Location | Class |
| --- | --- | --- |
| `selected` (blocks) | `DiagramStage.vue` | **B** unify ref |
| `selectedGraphicPathIds` | same | **B** |
| `selectedStrokeIds` | same | **C** parallel until UA1e |
| `selectionDomain` | same (~20 uses) | **C** temporary |
| `selectedPort`, `selectedSegment` | same | **D** sub-object / tool modes |
| Wire draft, vertex edit, symbol edit | same | **D** specialised modes |

### 3.2 Gestures & policy

| Artifact | Class | Notes |
| --- | --- | --- |
| `onGraphicPathPointerDown`, `onStrokePointerDown` | **B** | Same modifier story after Fix1 |
| `onStagePointerUp` marquee (3 branches) | **C** | Triple branch → one hit-test dispatcher |
| `focusGraphicPathSelection` / `focusStrokeSelection` | **C** | Mutual clears |
| `interactionPolicy.ts` lock helpers | **A** | Reuse in UA1e |
| `blockDragMode`, group expand on marquee | **D** | Block-specific |

### 3.3 Operations & clipboard

| Area | Class |
| --- | --- |
| `unlockedGraphicPathIds` / `unlockedStrokeIds` / block drag origins | **A** pattern — **capabilities** layer |
| `duplicateSelection`, `captureFragment`, nudge, delete | **B** — dispatch from normalised selection |
| HDL wire tools | **D** |

### 3.4 Appearance inspector

| Piece | Class |
| --- | --- |
| Shared `Appearance*Control.vue` | **A** |
| `appearanceGestureHost` | **A** |
| `graphicPathLineAppearance.ts` | **A** object adapter (paths) |
| `graphicPathSelectionAppearance.ts` (thin re-export) | **A** |
| `GraphicPathAppearancePanel` `paths[]` | **A** template for 3b.4 / 3b.6 |
| `StrokeAppearancePanel` single `stroke` | **C** → extend in 3b.4 |
| Block inline appearance template | **C** → migrate 3b.5 |
| `appearanceStroke` / `appearanceGraphicPathSelection` computeds | **C** — OR-chain blocks UA1e |
| Per-kind lock mixed computeds | **A** pattern for scalar aggregation |

---

## 4. UA1e target architecture (documentation)

### 4.1 Layers (aligns with Variante B + user principles)

```mermaid
flowchart TB
  subgraph input [Input]
    Click[Click / Marquee / Modifiers]
  end
  subgraph sel [Selection]
    US[Universal Object Selection refs]
    LE[Lock eligibility policy]
  end
  subgraph cap [Capabilities]
    OA[Object appearance adapters per kind]
    SA[Selection appearance view - intersection]
    OP[Operation permissions per op and kind]
  end
  subgraph ui [UI]
    IN[One inspector shell + shared controls]
  end
  subgraph cmd [Commands]
    TX[Single transact / gesture per batch]
  end
  Click --> US
  LE --> US
  US --> SA
  OA --> SA
  SA --> IN
  US --> OP
  IN --> TX
```

### 4.2 Cross-type appearance (illustrative, not implemented)

| Field | Block | Path line | Stroke | Cross-type rule |
| --- | --- | --- | --- | --- |
| Colour | stroke | stroke | color | **Intersection** — one control |
| Opacity | strokeOpacity | strokeOpacity | opacity | **Intersection** |
| Width | strokeWidth | strokeWidth | size (brush) | **Similar name, different semantics** — show one row with capability label or split rows when mix includes stroke + path |
| Pattern | strokePattern | strokePattern | — | Hide if any selected stroke |
| Fill | fill | closed fill | — | Hide unless all support |
| Markers | — | open only | — | Hide unless all open paths |
| Text | style.text | — | — | Block-only section |

**No combinatorial inspectors:** one **selection adapter** computes `capabilities` + `AppearanceScalar` fields; object adapters supply per-kind batch `apply*`.

### 4.3 Reuse of current 3b work for UA1e

| Deliverable | UA1e reuse |
| --- | --- |
| `graphicPathLineAppearance` | Object adapter — unchanged |
| `GraphicPathAppearancePanel` with `paths[]` | Feeds from subset of universal selection |
| Shared controls + `useAppearanceNumericGesture` | Unchanged |
| Fix1 lock policy | Shared modifier semantics |
| `appearanceGestureHost` | Unchanged |
| `selectionDomain` + triple marquee | **Replace** — main throwaway cost |
| `appearanceStroke === 1` gate | **Replace** with selection adapter |

**Conclusion:** Finishing **object** adapters per kind (3b.1–3b.6) is **compatible** with UA1e; the expensive consolidation is **selection state + inspector routing**, not redoing path line aggregation.

---

## 5. Implementierungsreihenfolge — Variante A vs B

### Variante A — Roadmap wie freigegeben

**Order (updated):** 3b.3 markers → 3b.4 stroke multi → 3b.5 block panel → 3b.6 multi block → appearance consolidation → **UA1e.1** universal selection → **UA1d** text → **UA1e.2** groups. (3b.1–3b.2 **done** at UA1c.3b.2 close.)

| Pros | Cons |
| --- | --- |
| Lowest near-term regression risk; 3b.1/Fix1 Abnahme isoliert | `selectionDomain` + mutual `clear*` bleiben bis UA1e |
| Jeder Slice liefert nutzer sichtbaren Wert innerhalb einer Kategorie | Inspector computeds (`appearanceStroke` size===1) werden 3–4× erweitert dann UA1e ersetzt |
| Stroke/path/block adapters folgen gleiches Muster (geringe Überraschung) | Cross-type weiter unmöglich — dokumentierte UX-Lücke |
| Gates 1–22 stabil pro Slice | UA1e berührt ~DiagramStage selection/inspector breit (~geschätzt 200–400 LOC churn später) |

**Temporäre Parallelstruktur (eliminierbar bei UA1e):** `selectionDomain`, drei Marquee-Zweige, `focus*` mutual exclusion, getrennte Inspector-Template-Zweige (`strokeInspector` / `graphicPathInspector` / `oneBlock`).

**Nicht wegwerfbar:** `core/appearance/*`, shared controls, `interactionPolicy` lock helpers, gesture host.

### Variante B — „Universal Selection Foundation“ nach 3b.1

**Order:** 3b.1 abnehmen → schmale UA1e-Foundation (typed multi-set + unified marquee + modifier policy only, **ohne** vollständige Cross-Appearance) → 3b.2–3b.6 auf neuer Selection-Schicht.

| Pros | Cons |
| --- | --- |
| Weniger doppelte Arbeit an `focusGraphicPathSelection` / domain | Hoher sofortiger Regressionsdruck (Gates 6–22 + manuell) |
| 3b.4–3b.6 implementieren `paths[]`/`strokes[]` gegen echte Multi-Kind-Selection vorbereitet | Scope-Creep-Risiko wenn Foundation zu groß wird |
| Inspector-Routing einmal umbauen | Verzögert sichtbare 3b.2–3b.4 Features bis Foundation steht |
| Architecture First: weniger „provisorische“ Domains | Geschätzt **+2–4 Wochen** Foundation vor nächstem Appearance-Slice (Größenordnung, nicht kalibriert) |

### Empfehlung (Repository-basiert, Freigabe durch PL)

**Empfehlung: Variante A beibehalten**, mit expliziten Architektur-Leitplanken:

1. **3b.2–3b.4:** Object adapter + `Panel` mit `entities[]` / `paths[]` / `strokes[]` — **kein** zweites Panel pro Objektart.
2. **Inspector:** `appearanceStroke` nicht weiter verkomplizieren — für 3b.4 parallele Struktur wie `appearanceGraphicPathSelection` (`strokes.length >= 1`).
3. **UA1e Vorbereitung:** neue Hilfsfunktionen in `core/selection/` oder `view/selection/` (rein, testbar) statt weitere `selectionDomain`-Verzweigungen — nur wenn Slice-Bedarf; **nicht** vor 3b.1-Abnahme.
4. **UA1e:** ein Milestone für **Selection union** + ein für **cross-type appearance intersection**; Gruppen/HDL-Closure bleiben gekoppelt aber getrennt dokumentiert.

**Variante B** nur erwägen, wenn Product **cross-type move/copy** vor multi-stroke-appearance priorisiert — derzeit ist Appearance-3b der freigegebene Pfad.

**Roadmap:** see **§0** (updated 2026-12-06). **UA1e Foundation early (Variante B)** is **not** selected — text and cross-type selection wait for **UA1e.1** after appearance.

---

## 6. Auswirkungen auf Command API & Hosts

- Commands müssen **explizite ObjectRefs** tragen ([vision §2.8](diagram-lab-programmable-drawing-and-command-api-vision.md)), nicht `selectionDomain`.
- `setAppearance(targets[], patch)` mappt auf per-kind `setGraphicPathStyle` / `setStrokeAppearance` / `setBlockStyle` mit **capability filter** (locked → appearance erlaubt, move nicht).
- Host-Anwendungen (HDL vs illustrativ) können dieselbe Selection/Capability-Schicht nutzen; **Operationsadapter** filtern HDL-relevante Befehle.

---

## 7. Abgrenzung

| Item | This review |
| --- | --- |
| UA1c.3b.4 implementieren | **No** |
| UA1e implementieren | **No** |
| Roadmap dokumentieren | **Yes** — §0 order (2026-12-06) |
| Roadmap ohne Freigabe weiter ändern | **No** |
| UA1c.3b.1 Abnahme blockieren | **No** — stroke UI gap is explained |
| Produktcommit | **No** |

---

## 8. Manual acceptance alignment (user 2026-12-06)

Recorded in [diagram-lab-ua1c.3b.1-acceptance.md](diagram-lab-ua1c.3b.1-acceptance.md): F1-1…F1-4 **PASS**; F1-5, F1-6, M3b1-5, M3b1-9 pending confirmation; M3b1-8 **positive** after Fix1; overall **PENDING** until full sign-off.

---

## 9. Future consideration — selection filtering (subset of §10)

**Status (2026-12-08):** architecture consideration only. **No** UA1e.1c scope. See **§10** for the full interaction-policy frame. Implementation decided only after **UA1e.1g**.

**Use case (selective editing):** Decorative graphic paths/strokes on a sheet; author wants marquee/Ctrl+A **blocks only** without per-object lock.

| Principle | Detail |
| --- | --- |
| Separate from lock | Filter restricts **candidates**; lock still governs eligibility when included |
| Non-destructive | No geometry, appearance, or domain semantics change |
| Single owner | Filter runs **before** canonical `setCanonical` / `addCanonical`; no second selection domain or engine |
| Shared policy | One filter policy for **click**, **marquee**, and **select all** (**US-02**) |
| Hit tests | Per-kind geometry unchanged; filter drops refs after hit test |

**UA1e.1c hook:** Marquee/select-all **candidate aggregation** → optional `filterSelectionCandidates(refs, policy)` → single canonical write. Avoid triple legacy branches that cannot accept a filter pass. **Not** implemented in e1.1c.

**Cross-ref:** [parametric visibility](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md) — visibility ≠ selectability.

---

## 10. Future consideration — configurable interaction policies & protected educational templates

**Status (2026-12-08):** architecture and documentation only. Supports **Education First — Engineering Capable** and **Uniform Object Interaction — Specialized Object Semantics** ([extensible object vision](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md)). **Not** UA1e.1a–g scope; complete universal selection (**e1.1c–g**) on the **unchanged** roadmap before any policy product. **No** filter UI, editor modes, annotation layers, template protection, passwords, roles, new persistent attributes, or new dependencies.

### 10.1 Motivation — use cases

| ID | Scenario | Long-term need |
| --- | --- | --- |
| **UC-1** | Selective editing | Pick/edit functional objects only; decorations remain visible but not in selection candidates |
| **UC-2** | Presentation & live annotation | Base diagram protected during lecture; strokes/annotations added, later saved, discarded, or merged — aligned with [semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md) (stable ids, structured events, transient vs committed) |
| **UC-3** | Protected educational templates | Instructor ships partial diagrams; prompts, testbenches, decoration protected; students add blocks/wires; protected **functional** blocks may still expose allowed ports, parameters, runtime UI |
| **UC-4** | Optional authenticated protection | Changing template protection / edit profile may require password or server authorization — **distinct** from local file tampering; no security guarantee for freely copied `.diagram.json` |

### 10.2 Concepts — keep separate

| Concept | Role |
| --- | --- |
| **Visibility** | What is shown (presentation / parametric visibility) |
| **Selectability** | Whether an instance may enter **canonical selection** (filter/policy) |
| **Object capabilities** | What operation classes exist for a kind (move, appearance, …) |
| **Object lock** | Per-instance edit lock (existing; Alt may lift **selection** only) |
| **Editing permissions** | Whether a **command** may mutate a ref in the current profile (fail closed at operation entry, not only disabled widgets) |
| **Template protection** | Persistent or packaged rules: which refs/regions are immutable for a given exercise |
| **Functional enable/disable** | Runtime/sim participation without deleting geometry |
| **Runtime state** | Non-persistent decoders, sessions, playback |
| **User authorization** | Who may change protection definitions (UC-4) |

Selection filtering affects **selectability** only. Template protection and editing permissions gate **mutations** after selection. None of these replace the single canonical selection owner.

### 10.3 Interaction profiles (illustrative, not binding schema)

All profiles use the **same** canonical object model, selection owner, geometry, appearance, and transaction spine:

| Profile | Intent |
| --- | --- |
| **Authoring** | Full edit; default today |
| **Presentation & annotation** | Base content protected; annotation kinds selectively editable; commit/merge flows TBD |
| **Student exercise** | Template-defined protected vs student-owned regions |
| **Interactive viewer** | Parameter/runtime interaction on allowed refs; structural edit restricted |

**Three responsibility layers (do not conflate):**

1. **Ephemeral editor profile** — session/view state (filter, mode).
2. **Persistent template protection** — document or package metadata (design TBD; not authorized now).
3. **Authorization** — who may edit protection metadata (local password vs server — UC-4).

No commitment to final policy schema, layer system, role model, or annotation document model.

### 10.4 Enforcement architecture (directional)

```mermaid
flowchart TB
  subgraph pick [Selection path]
    HT[Per-kind hit test]
    AG[Aggregate ObjectRefs]
    SF[Optional selection filter]
    CAN[setCanonical / addCanonical]
  end
  subgraph edit [Edit path]
    CMD[Command / gesture entry]
    EP[Editing permission check]
    CAP[Capability + lock check]
    TX[Single transaction / history]
  end
  HT --> AG --> SF --> CAN
  CMD --> EP --> CAP --> TX
```

- **Selection:** filter **before** canonical write (**§9**); shared for click, marquee, select all.
- **Editing:** permission checks on **canonical operations** (align **US-04**, [command API](diagram-lab-programmable-drawing-and-command-api-vision.md) explicit `ObjectRef[]` targets) so UI hiding is not the only guard.
- **Presentation recording:** annotation events reference stable ids; merging/discarding annotation sessions is a **document/package** concern, not a second selection engine ([semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md)).

### 10.5 UA1e.1c compatibility (decision review)

| Item | Position |
| --- | --- |
| Candidate aggregation (e1.1c) | Enables future `filterSelectionCandidates` without rework |
| Editing permissions | **Out of e1.1c** — continue mixed-op blocks from e1.1b |
| Template / annotation storage | **Out of e1.1c** |
| Roadmap | **UA1e.1a–g unchanged** |

### 10.6 Cross-references

| Topic | Document |
| --- | --- |
| Universal selection spine | This review **US-01–US-12**; [UA1e.1 preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) |
| Extensible objects & education | [Extensible object vision](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) |
| Templates & generators | [Programmable educational authoring](diagram-lab-programmable-educational-authoring-vision.md) |
| Live presentation | [Semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md) |
| Scripted / validated edits | [Command API vision](diagram-lab-programmable-drawing-and-command-api-vision.md) |
| Strategic north star | [Strategic vision](diagram-lab-strategic-vision.md) § Education First |

**Implementation:** separate freigabe after **UA1e.1g** consolidation (and any ADR for template protection storage).

---

## 11. Selection recovery, selection history, and reusable selection sets (vision)

**Status:** Documentation only (Dec 2026). **No implementation** in UA1e.1e P2/P3. Optional decision gate after **UA1e.1g**.

### 11.1 Restore previous selection

Users should be able to recover a **recent, user-meaningful** canonical selection after an accidental empty-canvas click — conceptually similar to *Previous Selection* / *Reselect* in CAD tools.

- Store **one** (or a small bounded stack of) previous **canonical** `ObjectRef[]` snapshots in the **selection owner** view/session layer — not every internal mutation.
- Restore via a future shortcut after **shortcut conflict analysis** — not specified here.
- Repeated empty clicks must not erase the last recoverable snapshot unintentionally.

### 11.2 Selection history (optional later)

Navigate among several prior selections **independently** of document undo/redo. Selection history must not write document geometry, dirty flags, or transaction history.

### 11.3 Selection clipboard (not object clipboard)

Explicit **save / recall selection** of canonical refs — optional named slots, reusable snapshots, named sets in **project resources** (persistent sets would use normal project transactions; ephemeral recall would not).

### 11.4 Boundaries

| Rule | Detail |
| --- | --- |
| References, not copies | Snapshots hold `ObjectRef[]`; they do not duplicate geometry |
| Scope | Project + sheet validity; prune missing ids on restore |
| Owner | Single canonical selection owner — **no** second active collection |
| Locks / filters | Restore respects lock policy and future selection filters |
| Cross-project | No silent cross-project restore |
| Distinction | Selection sets ≠ object groups ≠ functional hierarchy |

Cross-ref: [UA1e.1c preflight](diagram-lab-ua1e.1c-architecture-preflight.md) view memory; [command API](diagram-lab-programmable-drawing-and-command-api-vision.md) explicit targets.

---

*End of architecture review — implementation requires separate freigabe per slice or UA1e.*