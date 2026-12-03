import type { BlockGroup, DiagramDocument } from './document'

/** Groups that contain `blockId`. */
export function groupsContainingBlock(document: DiagramDocument, blockId: string): BlockGroup[] {
  return document.groups.filter((group) => group.blockIds.includes(blockId))
}

/** First group containing the block (deterministic order in `document.groups`). */
export function primaryGroupForBlock(document: DiagramDocument, blockId: string): BlockGroup | null {
  return groupsContainingBlock(document, blockId)[0] ?? null
}

/** If every member of a group is in `blockIds`, add missing members. */
export function expandSelectionToCompleteGroups(document: DiagramDocument, blockIds: string[]): string[] {
  const set = new Set(blockIds)
  let grew = true
  while (grew) {
    grew = false
    for (const group of document.groups) {
      if (group.blockIds.length < 2) continue
      if (!group.blockIds.some((id) => set.has(id))) continue
      for (const id of group.blockIds) {
        if (!set.has(id)) {
          set.add(id)
          grew = true
        }
      }
    }
  }
  return [...set]
}

/** Group whose member set equals `selected` exactly (one group only). */
export function groupMatchingSelection(document: DiagramDocument, selected: ReadonlySet<string>): BlockGroup | null {
  if (selected.size < 2) return null
  const matches = document.groups.filter(
    (group) => group.blockIds.length === selected.size && group.blockIds.every((id) => selected.has(id)),
  )
  return matches[0] ?? null
}

/** Groups whose members are all inside `selected`. */
export function groupsWhollyContainedInSelection(document: DiagramDocument, selected: ReadonlySet<string>): BlockGroup[] {
  return document.groups.filter((group) => group.blockIds.length > 0 && group.blockIds.every((id) => selected.has(id)))
}

export type GroupBounds = { x: number; y: number; width: number; height: number }

/** Axis-aligned bounds of blocks (diagram coordinates). */
export function boundsOfBlocks(document: DiagramDocument, blockIds: string[]): GroupBounds | null {
  const blocks = document.blocks.filter((block) => blockIds.includes(block.id))
  if (blocks.length === 0) return null
  const x1 = Math.min(...blocks.map((b) => b.x))
  const y1 = Math.min(...blocks.map((b) => b.y))
  const x2 = Math.max(...blocks.map((b) => b.x + b.width))
  const y2 = Math.max(...blocks.map((b) => b.y + b.height))
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 }
}

export function renameGroup(document: DiagramDocument, groupId: string, name: string): boolean {
  const trimmed = name.trim()
  const group = document.groups.find((item) => item.id === groupId)
  if (!group || !trimmed) return false
  group.name = trimmed
  return true
}

/** Drop groups with fewer than two members after membership edits. */
export function pruneSingletonGroups(document: DiagramDocument): void {
  document.groups = document.groups.filter((group) => group.blockIds.length >= 2)
}