/**
 * Restore pre–Fix-1 `priorDocumentId === location.documentId && memory` guard in a DiagramStage copy.
 */

import { readFileSync, writeFileSync } from 'node:fs'

const path = process.argv[2]
if (!path) {
  console.error('usage: tsx ua1e1c-restore-prefix-fix1-guard.ts <DiagramStage.vue>')
  process.exit(1)
}

const postFix = `  const memory = viewMemory.get(viewMemoryKeyForLocation(location))
  if (memory) {
    universalSelection.setCanonical(memory.selection)
    universalSelection.pruneForSheet(sheet)
  } else {
    universalSelection.clearCanonical()
  }`

const preFix = `  const priorDocumentId = prior?.documentId ?? null
  const memory = viewMemory.get(viewMemoryKeyForLocation(location))
  if (priorDocumentId === location.documentId && memory) {
    universalSelection.setCanonical(memory.selection)
    universalSelection.pruneForSheet(sheet)
  } else {
    universalSelection.clearCanonical()
  }`

const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
const normalizedPost = postFix.replace(/\r\n/g, '\n')
const normalizedPre = preFix.replace(/\r\n/g, '\n')
if (!text.includes(normalizedPost)) {
  console.error('prefix-fix1-guard: post-fix selection block not found')
  process.exit(1)
}
writeFileSync(path, text.replace(normalizedPost, normalizedPre), 'utf8')
console.log('prefix-fix1-guard: restored sameDocument selection guard')