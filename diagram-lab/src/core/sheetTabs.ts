import { componentById, documentById, type DiagramProject, type InstanceStep } from './component'
import { breadcrumbs, resolveLocation, type HierarchyLocation } from './navigate'

/** Open editor tab — one tab per editable document definition within a project. */
export type SheetTabState = {
  key: string
  documentId: string
  label: string
  steps: InstanceStep[]
}

export function sheetTabKeyForDocument(projectId: string, documentId: string): string {
  return `${projectId}:doc:${documentId}`
}

export function sheetTabKeyFromLocation(location: HierarchyLocation): string {
  return sheetTabKeyForDocument(location.projectId, location.documentId)
}

/** Per-document viewport/selection memory (distinct from hierarchy path identity). */
export function viewMemoryKeyForLocation(location: HierarchyLocation): string {
  return sheetTabKeyForDocument(location.projectId, location.documentId)
}

/** @deprecated Path-based key — hierarchy navigation only; do not use for editor tabs. */
export function hierarchyPathKey(projectId: string, steps: InstanceStep[]): string {
  return `${projectId}:${steps.map((step) => step.blockId).join('/')}`
}

export function sheetTabLabelForDocument(project: DiagramProject, location: HierarchyLocation): string {
  if (location.documentId === project.rootDocumentId && location.steps.length === 0) {
    return project.name
  }
  if (location.componentId) {
    const component = componentById(project, location.componentId)
    if (component) return component.name
  }
  const sheet = documentById(project, location.documentId)
  if (location.steps.length === 0) return project.name
  const trail = breadcrumbs(project, location)
  const last = trail[trail.length - 1]
  return last?.label ?? sheet?.id ?? 'Sheet'
}

export function cloneSteps(steps: InstanceStep[]): InstanceStep[] {
  return steps.map((step) => ({ ...step }))
}

export function initialSheetTabs(project: DiagramProject, location: HierarchyLocation): SheetTabState[] {
  const key = sheetTabKeyFromLocation(location)
  return [
    {
      key,
      documentId: location.documentId,
      label: sheetTabLabelForDocument(project, location),
      steps: cloneSteps(location.steps),
    },
  ]
}

export function ensureOpenSheetTab(
  tabs: SheetTabState[],
  project: DiagramProject,
  location: HierarchyLocation,
): SheetTabState[] {
  const key = sheetTabKeyFromLocation(location)
  const label = sheetTabLabelForDocument(project, location)
  const steps = cloneSteps(location.steps)
  const existing = tabs.find((tab) => tab.key === key)
  if (existing) {
    existing.label = label
    existing.documentId = location.documentId
    existing.steps = steps
    return tabs
  }
  return [...tabs, { key, documentId: location.documentId, label, steps }]
}

export function closeSheetTab(
  tabs: SheetTabState[],
  key: string,
): { tabs: SheetTabState[]; closed: boolean; reason: 'ok' | 'last-tab' | 'missing' } {
  if (!tabs.some((tab) => tab.key === key)) return { tabs, closed: false, reason: 'missing' }
  if (tabs.length <= 1) return { tabs, closed: false, reason: 'last-tab' }
  return { tabs: tabs.filter((tab) => tab.key !== key), closed: true, reason: 'ok' }
}

export function locationForSheetTab(project: DiagramProject, tab: SheetTabState): HierarchyLocation {
  return resolveLocation(project, tab.steps).location
}

export function pickTabAfterClose(tabs: SheetTabState[], closedIndex: number): SheetTabState {
  const fallbackIndex = Math.max(0, Math.min(closedIndex, tabs.length - 1))
  return tabs[fallbackIndex]!
}