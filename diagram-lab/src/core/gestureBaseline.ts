/**
 * Sheet-local gesture baseline (OPT-2). Immutable baseline per gesture; active sheet deep-cloned per preview.
 */

import type { ComponentDefinition, DiagramProject } from './component'
import type { DiagramDocument } from './document'
import { parseProject, serializeProject } from './project'
import {
  recordProjectPreviewActiveDocumentClone,
  recordProjectPreviewInactiveDocumentAliases,
} from './editingInstrumentation'

export type GesturePreviewRestore = 'full-project' | 'sheet-local'

export type GestureBeginOptions = {
  activeDocumentId: string
  previewRestore: GesturePreviewRestore
}

/** Immutable project snapshot captured once at gesture begin. */
export type GestureBaselineHandle = {
  readonly baselineFingerprint: string
  readonly id: string
  readonly name: string
  readonly rootDocumentId: string
  readonly components: readonly ComponentDefinition[]
  readonly extra: Readonly<Record<string, unknown>>
  /** Canonical document order (ids). */
  readonly documentOrder: readonly string[]
  /** Frozen baseline document subtrees — must not be mutated. */
  readonly documentsById: ReadonlyMap<string, Readonly<DiagramDocument>>
}

let mutationGuardEnabled = false

/** Test-only: throw when code mutates a frozen baseline document. */
export function setGestureBaselineMutationGuard(on: boolean): void {
  mutationGuardEnabled = on
}

export function captureGestureBaseline(project: DiagramProject): GestureBaselineHandle {
  const baselineFingerprint = serializeProject(project)
  const canonical = parseProject(baselineFingerprint)
  const documentsById = new Map<string, Readonly<DiagramDocument>>()
  for (const document of canonical.documents) {
    const frozen = structuredClone(document) as DiagramDocument
    if (mutationGuardEnabled) deepFreezeDiagramDocument(frozen)
    documentsById.set(document.id, Object.freeze(frozen) as Readonly<DiagramDocument>)
  }
  return {
    baselineFingerprint,
    id: canonical.id,
    name: canonical.name,
    rootDocumentId: canonical.rootDocumentId,
    components: Object.freeze(structuredClone(canonical.components)) as readonly ComponentDefinition[],
    extra: Object.freeze({ ...canonical.extra }) as Readonly<Record<string, unknown>>,
    documentOrder: Object.freeze(canonical.documents.map((document) => document.id)) as readonly string[],
    documentsById,
  }
}

export function restoreProjectForSheetLocalPreview(
  handle: GestureBaselineHandle,
  activeDocumentId: string,
): DiagramProject {
  const template = handle.documentsById.get(activeDocumentId)
  if (!template) throw new Error('The active sheet is not in the gesture baseline.')
  const active = structuredClone(template) as DiagramDocument
  recordProjectPreviewActiveDocumentClone()
  let inactiveAliases = 0
  const documents = handle.documentOrder.map((id) => {
    if (id === activeDocumentId) return active
    const baselineDoc = handle.documentsById.get(id)
    if (!baselineDoc) throw new Error('A baseline document is missing.')
    inactiveAliases += 1
    return baselineDoc as DiagramDocument
  })
  recordProjectPreviewInactiveDocumentAliases(inactiveAliases)
  return {
    schemaVersion: 1,
    id: handle.id,
    name: handle.name,
    rootDocumentId: handle.rootDocumentId,
    documents,
    components: [...handle.components],
    extra: { ...handle.extra },
  }
}

function deepFreezeDiagramDocument(doc: DiagramDocument): void {
  Object.freeze(doc)
  for (const block of doc.blocks) Object.freeze(block)
  for (const port of doc.ports) Object.freeze(port)
  for (const segment of doc.segments) Object.freeze(segment)
  for (const net of doc.nets) Object.freeze(net)
  for (const symbol of doc.symbols) Object.freeze(symbol)
}