/**
 * Revert Fix B (hierarchy open snapshot) in a DiagramStage copy; Fix A restore guard remains active.
 */

import { readFileSync, writeFileSync } from 'node:fs'

const path = process.argv[2]
if (!path) {
  console.error('usage: tsx ua1e1c-restore-prefix-fix1b-snapshot.ts <DiagramStage.vue>')
  process.exit(1)
}

let text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n')

const openInstancePost = `  const stashed = hierarchyOpenSelectionSnapshot !== null
  if (stashed) stashViewMemoryForHierarchyOpen(location)
  showLocation(move.location, true, !stashed)`

const openInstancePre = `  showLocation(move.location, true)`

const nodeClickPost = `  const preClickSelection = normalizeRefs([...canonicalSelection.value])
  applyCanonicalObjectClick(
    canonicalClickInput({ kind: 'block', id }, payload.event, block?.locked === true),
  )
  if (payload.event.detail === 1) {
    const openKind = blockOpenKind(id)
    if (openKind === 'diagram' || openKind === 'other') hierarchyOpenSelectionSnapshot = preClickSelection
    else hierarchyOpenSelectionSnapshot = null
  }`

const nodeClickPre = `  applyCanonicalObjectClick(
    canonicalClickInput({ kind: 'block', id }, payload.event, block?.locked === true),
  )`

if (!text.includes(openInstancePost)) {
  console.error('prefix-fix1b: openInstance block not found')
  process.exit(1)
}
text = text.replace(openInstancePost, openInstancePre)
if (!text.includes(nodeClickPost)) {
  console.error('prefix-fix1b: onNodeClick snapshot block not found')
  process.exit(1)
}
writeFileSync(path, text.replace(nodeClickPost, nodeClickPre), 'utf8')
console.log('prefix-fix1b: reverted hierarchy open snapshot (Fix B)')