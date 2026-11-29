import { serialize, type DiagramDocument } from '../core/document'

export function documentSerializedHash(doc: DiagramDocument): string {
  const text = serialize(doc)
  let hash = 0
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) | 0
  }
  return (hash >>> 0).toString(16)
}

export function blockPositionDigest(doc: DiagramDocument): string {
  return doc.blocks
    .map((block) => `${block.id}:${block.x},${block.y}`)
    .sort()
    .join('|')
}