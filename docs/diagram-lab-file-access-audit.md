# Diagram Lab — File Access and Save Workflow Audit

**Status:** Read-only audit (2026-12-02). **Backlog** — no implementation authorized until after L1a checkpoint and L2a.  
**Related:** [diagram-editor-roadmap.md](diagram-editor-roadmap.md) (D1 Save/load), [diagram-lab-l0-symbol-library-architecture.md](diagram-lab-l0-symbol-library-architecture.md), [diagram-lab-l1a-acceptance.md](diagram-lab-l1a-acceptance.md).

---

## 1. Observed behavior (user report)

| Observation | Assessment |
| --- | --- |
| Cursor embedded browser shows a native save dialog; Chrome initially downloaded straight to the default folder | **Consistent with browser policy**, not a Diagram-Lab defect. Chrome option *“Ask where to save each file before downloading”* restores a full dialog (`blob:http://localhost:…` in the title bar). |
| Suggested download name is `doc_<hex>.json` (or project id) | **Confirmed in code** — see §2. |
| User cannot “Save again to the same path” with Ctrl+S | **Expected** with anchor/blob download — no file handle is retained. |

Screenshot evidence: `image(20261202-195434).png`.

---

## 2. Confirmed implementation (code)

### 2.1 Blob download (diagram, project, library export)

All user-facing JSON exports from the main editor use the same helper in `diagram-lab/src/view/DiagramStage.vue`:

```5302:5308:diagram-lab/src/view/DiagramStage.vue
function download(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
```

**Save** (`save()`):

- **Project mode** (`project` + `transactions`): serializes project → `projectStorage.save` (in-memory `JsonProjectStorage`) → `download(\`${savedProject.id}.json\`, snapshot)` → `transactions.markSaved()` when fingerprint matches.
- **Single-document mode**: `storage.save` (`JsonRecordStorage`) → `download(jsonFileName(doc), serialize(doc))`.

**Library export:** `download('lib_user.json', serializeLibrary(...))` (fixed filename).

**Open / import:** hidden `<input type="file">` — `onFile` / `onLibraryFile`; no write path association.

There is **no** use of `showSaveFilePicker`, `showOpenFilePicker`, or `FileSystemFileHandle` anywhere in the repository.

### 2.2 Filenames vs identity

| Concept | Where stored | Used as download name? |
| --- | --- | --- |
| Document id | `DiagramDocument.id` (`createId('doc')` in `emptyDocument`) | **Yes** — `jsonFileName(doc)` → `` `${doc.id}.json` `` (`storage.ts`) |
| Project id | `DiagramProject.id` | **Yes** — `` `${savedProject.id}.json` `` |
| Project title | `DiagramProject.name` | Status text only; **not** the download name |
| Library id / name | `SymbolLibrary.id` / `.name` | Export uses constant `lib_user.json`; library **name** is inside JSON |
| “Display name” for flat diagram | `diagramName(doc)` = first block name or `doc.id` | Listed in `JsonRecordStorage.list()` only; **not** used for Save |

**Conclusion:** Internal ids and file names are **not** separated today. Document title / project name are **not** the suggested filesystem name.

### 2.3 Persistence vs export

| Layer | Role today |
| --- | --- |
| `DiagramStorage` / `JsonRecordStorage` | In-memory map keyed by `doc.id`; canonical JSON via `serialize` / `parseDocument` |
| `JsonProjectStorage` | Same pattern for multi-sheet projects |
| `LibraryStorage` / `IndexedDbLibraryStorage` | IndexedDB (`diagram-lab` / `libraries`); JSON backup via Export |
| File on disk | **Only** via blob download; **Reload** reads last in-memory snapshot, not the user’s chosen path |

Roadmap D1 already records: *“Save downloads `{id}.json`. Reload reads the stored text.”* ([diagram-editor-roadmap.md](diagram-editor-roadmap.md)).

### 2.4 Dirty state

`TransactionManager` supports `isDirty` / `markSaved()` (project mode; heavily tested in `selfcheck.ts`). The **Vue shell does not surface** dirty state in the toolbar or window title; only occasional status strings after save.

---

## 3. Reusable infrastructure

Existing abstractions align with a future **file-access provider** without a parallel document model:

| Contract | Location | Canonical payload |
| --- | --- | --- |
| `DiagramStorage` | `diagram-lab/src/core/storage.ts` | `serialize(doc)` / `parseDocument` |
| `LibraryStorage` | `diagram-lab/src/core/library.ts` | `serializeLibrary` / `parseLibrary` |
| Project session | `diagram-lab/src/core/project.ts` | `serializeProject` / `parseProject` |

Comment on `DiagramStorage` already states that *“A file download, a workspace folder, or a course server can implement the same methods.”*

**Import paths** (library merge, project load, flat document) already parse canonical JSON; a file provider would feed the same parsers.

---

## 4. Browser capabilities and limitations

| Mechanism | Save dialog | Overwrite same file | Repeat Ctrl+S | Firefox | Cursor webview |
| --- | --- | --- | --- | --- | --- |
| `<a download>` + Blob URL | Browser-dependent (Chrome setting) | No handle | New download each time | Similar | Often behaves like “ask every time” |
| File System Access API | `showSaveFilePicker` | Yes with permission | Yes | Limited / different UX | **Needs explicit probe** when implementing |
| `<input type="file">` Open | N/A | N/A | N/A | OK | OK |
| Local backend (future) | Server UI | Yes | Yes | Via HTTP | Via HTTP |

**No backend required** for a first professional milestone on Chromium; keep HTTP provider as optional third implementation.

---

## 5. Target semantics (product — not implemented)

Distinction recommended for a later **File Access and Document Lifecycle** milestone:

| Action | Behavior |
| --- | --- |
| **Save** (Ctrl+S) | Write to bound file if handle exists; else Save As |
| **Save As** (Ctrl+Shift+S) | Picker; bind new handle |
| **Export** | Separate artifacts (library JSON, future SVG/PNG) without rebinding document target |

Separate fields (future session metadata, not necessarily in diagram schema):

| Field | Example |
| --- | --- |
| Internal id | `doc_e1cfb545e996` |
| Document / project title | BPSK Transmitter |
| Bound file name | `bpsk-transmitter.diagram.json` |
| Library export | `communication-systems.library.json` |

Serialization of diagram/project/library **content** stays unchanged; only editor session tracks `fileHandle` + `displayFileName`.

---

## 6. Proposed minimal implementation milestone (backlog)

**Milestone ID (proposal):** `FA1` — File Access and Document Lifecycle (post–L1a, not blocking L2a).

| Step | Scope | Risk |
| --- | --- | --- |
| FA1.1 | `FileAccessProvider` interface: `open`, `save`, `saveAs`, `export` + capability probe | Low — wiring only |
| FA1.2 | `BlobDownloadProvider` (current behavior) as default fallback | Low |
| FA1.3 | `suggestedExportName(project \| doc)` from human title + safe slug + suffix (`.diagram.json`, `.library.json`) | Low — UX only |
| FA1.4 | Optional `NativeFileSystemProvider` (Chromium) with handle retention + permission re-request | Medium — lifecycle, secure context |
| FA1.5 | UI: title/dirty indicator; separate Export menu entries | Medium |
| FA1.6 | Selfcheck + one Playwright save/open script (Chromium + fallback path) | Low |

**Explicitly out of FA1:** FastAPI workspace, Ginko remote libraries, ZIP sidecars, Obsidian sync.

**Priority relative to roadmap:** After **L1a** checkpoint and start of **L2a** (static SVG). User decision (2026-12-02): defer implementation until L2a and symbol pilot progress; keep this doc as backlog.

---

## 7. Audit summary

| Question | Answer |
| --- | --- |
| Blob URLs used? | **Yes** — sole save/export path in the editor UI |
| Chrome vs Cursor difference | **Browser download settings** + host webview defaults; not separate Diagram-Lab code paths |
| Filenames from ids? | **Yes** — `jsonFileName` / `project.id` |
| Title separate from filename? | **Project/document names exist in JSON**; **not** tied to download name |
| Storage abstractions ready? | **Yes** — `DiagramStorage`, `LibraryStorage`, project serializers |
| FSAA in repo? | **No** |
| Parallel persistence model needed? | **No** — add providers around existing canonical JSON |

---

## 8. Recovery / user guidance (current product)

- Enable Chrome *ask where to save* for a full dialog today.
- Rename files manually after download until FA1.3.
- Use **Load file** to reopen; **Reload** only restores the last **in-session** snapshot from Save, not the file on disk.