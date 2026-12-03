import { createId, type DiagramDocument, type Endpoint } from './document'
import { emptyDocument } from './edit'
import { portAnchor } from './geometry'
import { addSymbolPort, addSymbolShape, defineSymbol, instantiateSymbol } from './symbols'

export const FIX1_JNC_FEED = 'jnc_feed_fix1'
export const FIX1_JNC_W1 = 'jnc_w1_fix1'

function wire(
  doc: DiagramDocument,
  id: string,
  netId: string,
  points: Array<{ x: number; y: number }>,
  start: Endpoint,
  end: Endpoint,
): void {
  doc.segments.push({ id, netId, routed: 'manual', points, start, end })
}

/**
 * Minimal reproduction of manual acceptance M01:
 * Ext feeds a junction that branches to W1/W3; W1 continues to W2 (stationary) and a stub; W3 has an out stub; Ext has an in stub.
 */
export function g1g2Fix1BranchedIslandSheet(): DiagramDocument {
  const doc = emptyDocument()
  doc.id = 'doc_g1g2_fix1'

  const cell = defineSymbol(doc, { name: 'Cell', width: 88, height: 56, ports: [] })
  addSymbolShape(doc, cell, { kind: 'rect', x: 6, y: 6, width: 76, height: 44 })
  const pinL = addSymbolPort(doc, cell, { name: 'in', side: 'left', t: 0.5 })!
  const pinR = addSymbolPort(doc, cell, { name: 'out', side: 'right', t: 0.5 })!

  const ext = instantiateSymbol(doc, cell, { x: 80, y: 360 }, 'Ext')!
  const w1 = instantiateSymbol(doc, cell, { x: 360, y: 200 }, 'W1')!
  const w2 = instantiateSymbol(doc, cell, { x: 600, y: 200 }, 'W2')!
  const w3 = instantiateSymbol(doc, cell, { x: 360, y: 360 }, 'W3')!

  const port = (blockId: string, symbolPortId: string): string => {
    const hit = doc.ports.find((item) => item.blockId === blockId && item.symbolPortId === symbolPortId)
    if (!hit) throw new Error(`Missing port ${symbolPortId} on ${blockId}`)
    return hit.id
  }

  const extOut = port(ext, pinR)
  const extIn = port(ext, pinL)
  const w1In = port(w1, pinL)
  const w1Out = port(w1, pinR)
  const w2In = port(w2, pinL)
  const w3In = port(w3, pinL)
  const w3Out = port(w3, pinR)

  const netFeed = 'net_feed'
  const netW1 = 'net_w1_arm'
  doc.nets.push({ id: netFeed, name: 'feed' }, { id: netW1, name: 'w1arm' })

  const feedJ = { x: 240, y: 328 }
  doc.junctions.push({ id: FIX1_JNC_FEED, netId: netFeed, x: feedJ.x, y: feedJ.y })

  const extOutPt = portAnchor(doc, extOut)!
  wire(doc, 'seg_ext_feed', netFeed, [extOutPt, feedJ], { kind: 'port', portId: extOut }, { kind: 'junction', junctionId: FIX1_JNC_FEED })
  wire(doc, 'seg_feed_w1', netFeed, [feedJ, portAnchor(doc, w1In)!], { kind: 'junction', junctionId: FIX1_JNC_FEED }, { kind: 'port', portId: w1In })
  wire(doc, 'seg_feed_w3', netFeed, [feedJ, portAnchor(doc, w3In)!], { kind: 'junction', junctionId: FIX1_JNC_FEED }, { kind: 'port', portId: w3In })

  const stubExtIn = { x: extOutPt.x - 60, y: extOutPt.y }
  wire(
    doc,
    'seg_ext_in_stub',
    netFeed,
    [portAnchor(doc, extIn)!, stubExtIn],
    { kind: 'port', portId: extIn },
    { kind: 'free', x: stubExtIn.x, y: stubExtIn.y },
  )

  const w1J = { x: 500, y: 228 }
  doc.junctions.push({ id: FIX1_JNC_W1, netId: netW1, x: w1J.x, y: w1J.y })
  const w1OutPt = portAnchor(doc, w1Out)!
  wire(doc, 'seg_w1_j', netW1, [w1OutPt, w1J], { kind: 'port', portId: w1Out }, { kind: 'junction', junctionId: FIX1_JNC_W1 })
  wire(doc, 'seg_j_w2', netW1, [w1J, portAnchor(doc, w2In)!], { kind: 'junction', junctionId: FIX1_JNC_W1 }, { kind: 'port', portId: w2In })
  const stubW1 = { x: w1J.x, y: w1J.y + 72 }
  wire(doc, 'seg_w1_stub', netW1, [w1J, stubW1], { kind: 'junction', junctionId: FIX1_JNC_W1 }, { kind: 'free', x: stubW1.x, y: stubW1.y })

  const w3OutPt = portAnchor(doc, w3Out)!
  const stubW3 = { x: w3OutPt.x + 48, y: w3OutPt.y }
  const netW3Stub = createId('net')
  doc.nets.push({ id: netW3Stub, name: 'w3stub' })
  wire(doc, 'seg_w3_stub', netW3Stub, [w3OutPt, stubW3], { kind: 'port', portId: w3Out }, { kind: 'free', x: stubW3.x, y: stubW3.y })

  return doc
}