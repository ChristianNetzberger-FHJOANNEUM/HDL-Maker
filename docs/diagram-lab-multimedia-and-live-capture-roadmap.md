# Multimedia and Live Capture — Architecture Roadmap

**Status:** Planning only (2026-12-02). **No implementation.**  
**Related:** [adr-universal-symbol-artwork-and-asset-architecture.md](adr-universal-symbol-artwork-and-asset-architecture.md), [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md).

---

## 1. Scope

Plan **future** heterogeneous media without committing runtime code today. Extend artwork architecture **conceptually** so photos, plots, audio, and video do not require a second document model later.

---

## 2. Parametric scientific artwork (Python)

| Stage | User workflow | Execution | Canonical model |
| --- | --- | --- | --- |
| **A — External** | Generate SVG/PNG in Python; import file | User machine | Static asset + optional filename note in properties |
| **B — Integrated** | Trusted local generator + parameters | Approved host only | Asset bytes + optional `generatorRef` metadata |
| **C — Dynamic** | Simulation/runtime drives display | Separate runtime shell | Transient view state; static fallback in model |

**Deferred:** Auto-run imported/student Python. **Verified today:** Stage A via D3d import + checksum store.

---

## 3. Universal multimedia (future schema)

**Not in `ImageMime` today** — proposed as later `AssetRecord.mime` extensions:

| Kind | Example use | Playback |
| --- | --- | --- |
| Animated GIF/WebP | Scope loop | `<img>` |
| MP4/WebM | Spectrum analyzer clip | `<video controls>` |
| MP3/WAV | Aliasing demo | `<audio controls>` |

**Policies (proposed):**

- Default **click-to-play**; no autoplay audio (browser policy).
- Loop/mute as **persistent** block properties; `currentTime` / playing = **transient** (no history).
- Poster image for video export/static viewer.

**Interaction contract:** Media controls must not steal wire/port gestures; use dedicated hit chrome or preview mode.

---

## 4. Live capture workflow (future)

```mermaid
sequenceDiagram
  participant U as User
  participant E as Editor shell
  participant R as MediaRuntime
  participant M as Canonical model
  U->>E: Insert camera block
  U->>E: Explicit Start camera
  E->>R: getUserMedia stream
  R-->>E: Live preview transient
  U->>E: Capture still
  E->>M: Transaction storeAsset
  M-->>E: Persistent ImageAsset
  U->>E: Save / export package
```

**Never on document open:** camera, microphone, screen capture.

**APIs to evaluate later:** `MediaDevices`, `getDisplayMedia`, canvas snapshot, `MediaRecorder`.

**Privacy:** visible indicator; consent for classroom; student submissions treated as **untrusted** (size, mime, malware scan at import).

---

## 5. Asset management (target architecture)

Unify under repository interface (proposed):

| Operation | Transaction? | Undo? |
| --- | --- | --- |
| Import asset | Yes | Yes |
| Replace asset content | Yes | Yes |
| Detach reference from symbol | Yes | Yes |
| Garbage-collect unreferenced | Yes (explicit cmd) | Yes |
| Playback pause | No | No |

**Verified pattern to extend:** `storeAsset` checksum dedup in `assets.ts`.

**Risks:**

- Project-snapshot undo (D5b) + large binaries → sidecar files for directory/ZIP mode.
- Quota limits in IndexedDB.

---

## 6. Browser and local storage adapters

| Host | Working storage | Archive |
| --- | --- | --- |
| Standalone lab | Download JSON; in-memory | User files |
| HDL-Maker | Project directories + FastAPI where used | Git |
| Obsidian | Vault-relative assets | Markdown embed |
| Student browser | IndexedDB session (EDU future) | Export package submission |

**No mandatory cloud.** Export must embed or bundle all referenced assets.

---

## 7. Portable formats (complementary)

| Format | Use | Status |
| --- | --- | --- |
| **Standalone JSON** | Small diagrams, email | **Verified** |
| **Directory project** | Git, Obsidian | Partial (HDL-Maker); diagram-lab primarily single JSON |
| **ZIP package** | Lab submissions, multimedia | **Proposed**; comment in `assets.ts` |

**Single canonical parse path** for diagram JSON across formats; ZIP = manifest + files.

**Validation:** path traversal, zip bombs, mime sniffing — at import gate.

---

## 8. Phased delivery (media track)

| Phase | Deliverable | Depends on |
| --- | --- | --- |
| **L2** | Static images/SVG (vertical slice) | Phase S, ADR assets |
| **V1** | Viewer renders embedded images | D5f slice |
| **M1** | Webcam snapshot → asset | Explicit freigabe |
| **M2** | Video/audio playback blocks | AssetRecord schema |
| **P1** | Lab submission ZIP | M1 + export |
| **X** | Integrated Python generator | Trusted host policy |

---

## 9. Explicit deferrals

WebRTC streaming in saved JSON, autoplay audio, student Python execution, OPFS choice, desktop codecs, Package B/C perf.