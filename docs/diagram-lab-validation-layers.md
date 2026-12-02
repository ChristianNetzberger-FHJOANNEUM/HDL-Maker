# Diagram Lab — Validation Layers (Planning)

**Status:** Architecture note only — no ERC or extra semantic gates in W1.  
**Related:** [diagram-lab-w1-stub-continuation.md](diagram-lab-w1-stub-continuation.md), [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md).

The generic diagram core must stay usable for scientific authoring, HDL, and incomplete work-in-progress sheets. Validation is **layered**; upper layers must not collapse into connectivity rules.

| Layer | Responsibility | W1 / current core |
| --- | --- | --- |
| **Model integrity** | Valid IDs, references, endpoints, segment geometry | `refreshSegment`, selfcheck, save/load |
| **Connectivity rules** | Which connection **operations** are allowed | `probeWire`, `commitWire`, `probeConnectFreeEnd`, `extendSegment` |
| **ERC (electrical)** | Driver conflicts, floating inputs, etc. | **Not implemented** |
| **HDL semantic** | Types, widths, interfaces | **Not implemented** (HDL-Maker pipeline) |
| **Simulation** | Runnable semantics | Outside diagram-lab |
| **Application-specific** | BPSK, lab pilots, publication rules | Future pilots |

Port `direction` (`in` / `out` / `inout` / unspecified) affects **presentation** (arrows, markers), not `probeWire`. OUT→OUT or IN→IN links are structurally allowed today.

Do not fold HDL-style connection bans into the universal editor without an explicit upper layer and user-visible mode.