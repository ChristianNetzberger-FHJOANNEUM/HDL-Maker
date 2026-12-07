# Diagram Lab — Spatial Computing and XR Application Hosts Vision

**Status:** Architecture vision / documentation only (Dec 2026). **Not** implementation authorization. **Does not** port the Diagram Lab editor to VR, merge Astro-VR (`app_mele`) into this repository, or modify external projects.

**Related:** [Strategic vision §2.1](diagram-lab-strategic-vision.md), [hierarchical content and presentation viewports](diagram-lab-hierarchical-content-and-presentation-vision.md), [parametric visibility](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md), [backend services and device sessions](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md), [application controllers](diagram-lab-application-controllers-dataflow-and-external-io-vision.md), [extensible objects](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md), [graphic transform vision](diagram-lab-graphic-transform-and-effects-vision.md), [UA1e.1 universal selection](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md).

---

## C1 — Motivation

Diagram Lab should eventually support multiple **interaction environments**:

Desktop · mobile · presentation viewer · dashboard · **virtual / mixed / augmented reality** · spatial workspaces · remote laboratories.

**Reference device (illustrative):** Meta Quest 3.  
**Illustrative web stack:** WebXR, Three.js — **no** library commitment.

**Immediate scope:** architecture and pilots — **not** editor port.

---

## C2 — XR application host

```
Canonical Document → Shared Core → Application Runtime → Host-specific renderer + interaction adapter
```

| Host | Role |
| --- | --- |
| Desktop editor | Authoring, full tooling |
| Mobile host | Constrained editing / review |
| Presentation viewer | Steps, recording playback |
| Dashboard host | Instrumentation layouts |
| XR host | Spatial placement of panels and media |

**Shared:** document identity, resources, commands, capabilities, property bindings, [service contracts](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md).

**Host-specific:** layout, navigation, input mapping, runtime chrome, performance budgets.

**Rules:**

- No second canonical document format for VR.
- No requirement that temporary selection state syncs across simultaneous clients.

---

## C3 — Three integration levels (conceptual stages, not roadmap milestones)

| Level | Description |
| --- | --- |
| **XR-1 Virtual screen** | Existing 2D sheets on interactive surfaces in space |
| **XR-2 Spatial workspace** | Multiple sheets, viewports, control panels; 360° environments; markers; spatial media |
| **XR-3 Native spatial objects** | Optional true 3D geometry and spatial transforms — **not** prerequisite for XR-1/2 |

---

## C4 — Spatial representation

A 2D document remains **internally 2D** when displayed on a virtual panel.

| Space | Role |
| --- | --- |
| Local document coordinates | Authoring geometry |
| Panel coordinates | Hit testing on embedded surface |
| Spatial world coordinates | Headset room space |
| Viewer coordinates | Head pose |

**Z-order (2D)** ≠ **depth in room**. No general requirement to add 3D coordinates to every legacy object.

Cross-ref: [Presentation viewports](diagram-lab-hierarchical-content-and-presentation-vision.md); strategic [eight axes](diagram-lab-strategic-vision.md#21-one-canonical-document--multiple-independent-axes-long-term-orientation).

---

## C5 — Universal interaction mapping

| Input | Maps to |
| --- | --- |
| Mouse, keyboard, touch | Existing desktop patterns |
| VR controller, hand tracking, raycast | Panel hit test → ObjectRef → intent → capabilities → command |
| Voice, AI agent, command API | Same semantic operations |

**XR-1/2 rule:** no parallel edit engine — host adapter feeds the **same** command and selection architecture as UA1e.1+ ([extensible objects §A2](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md)).

Example chain:

`XR raycast → panel UV → hit testing → ObjectRef → interaction intent → capabilities → command`

---

## C6 — Spatial object candidates

Panorama · spatial panel · 3D model object · spatial marker · spatial audio · live video · interactive viewport · environment object · device representation · live measurement panel.

Not all must become canonical kinds — e.g. a **spatial panel** may be a placed [presentation viewport](diagram-lab-hierarchical-content-and-presentation-vision.md) instance.

---

## C7 — Reference pilot: Astro-VR / app_mele (external)

Private **Astro-VR** application as a **reference pilot** for spatial observatory control — **independent** of Diagram Lab repository integration.

**Documented building blocks (conceptual; implementation status only where evidenced in respective repos):**

- MeLE-class Windows astro computer
- 360° sky viewer
- Quest 3 client
- Astronomical object catalog and sky selection
- NINA-based capture / GoTo, SynScan mount control, PHD2 guiding
- Camera preview, weather (e.g. Ecowitt), remote communication
- Server-owned capture session

**Repository policy:** no merge of `app_mele` into HDL-Maker/Diagram-Lab; no immediate changes to that codebase from this vision task.

---

## C8 — Virtual observatory control room (scenario)

Immersive 360° sky with:

Object markers · telescope pose · planned targets · telescope/camera controllers · previews · histogram · guiding plot · weather · dewpoint alarm · capture sequencer · job progress · AI assistant panel.

Panels could be authored from **generic diagram objects** on desktop; XR host **reprojects** the same document.

---

## C9 — Server-owned device sessions

Desktop and Quest share **one backend** and **one capture session owner**.

| Rule | Rationale |
| --- | --- |
| No second capture engine for VR | Consistency and safety |
| Jobs not tied to browser lifetime | Headset off ≠ abort capture |
| Reconnect / recovery policies | Explicit state machines |
| Command ownership | Who may cancel or emergency-stop |
| UI state ≠ device state | Real hardware truth at gateway |

Cross-ref: [Job manager](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md#b5--job-manager-conceptual).

---

## C10 — Astronomical AI assistant (future pilot)

Voice or text requests for suitable targets; agent calls **deterministic** catalog, ephemeris, horizon, weather, and configuration services; results as markers, tables, time windows, and capture proposals.

**Forbidden:** direct telescope motion from raw model output — GoTo and similar require **validated commands** and approval path (see backend vision §B11).

---

## C11 — Remote laboratories and immersive education

Pilots: digital logic · communication systems · FPGA remote lab (e.g. Zybo) · virtual scope · real instruments · signal processing · spatial I/Q · interactive CAD · virtual planetarium · scientific 360° scenes.

**VR optional:** desktop must remain fully usable for coursework.

---

## C12 — Performance and rendering

Independent cadences: head tracking · XR render · panel texture · GUI · simulation · audio · measurement · weather · camera preview · AI latency.

Techniques: cached panel textures · selective invalidation · LOD · streaming · compression · view-dependent load · decimation · budgets.

**Example:** 8192×4096 RGBA panorama ≈ 128 MiB raw texture before mips/overhead — motivates streaming and compression.

**Open questions (prototype-gated):** crisp text/SVG/HTML on panels · raycast mapping · controller affordances · WebXR permissions · Quest thermals · spatial audio · MR passthrough · export fallback for non-XR hosts.

No feasibility claims without measured prototypes.

---

## D — Shared architecture principles

See [strategic vision §13](diagram-lab-strategic-vision.md#13-shared-architecture-principles-extended-vision-stack).

---

## Explicit non-goals

No WebXR dependency in editor; no app_mele changes; no Quest store deliverable; no mandatory VR for education content.