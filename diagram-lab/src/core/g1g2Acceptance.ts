import { addComponent, componentById, createProject, documentById, instantiateComponent, type DiagramProject } from './component'
import { createId, type DiagramDocument, type Endpoint } from './document'
import { emptyDocument, groupBlocks } from './edit'
import { portAnchor } from './geometry'
import { addNameLabel } from './nets'
import { addSymbolPort, addSymbolShape, defineSymbol, instantiateSymbol } from './symbols'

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

/** Root sheet for manual G1/G2 acceptance: graphical group, wired group, junction branch, hierarchy instance. */
export function g1g2AcceptanceSheet(): DiagramDocument {
  const doc = emptyDocument()
  doc.id = 'doc_g1g2'

  const gfxA = 'blk_gfx_a'
  const gfxB = 'blk_gfx_b'
  doc.blocks.push(
    { id: gfxA, name: 'GfxA', x: 48, y: 48, width: 96, height: 56 },
    { id: gfxB, name: 'GfxB', x: 168, y: 48, width: 96, height: 56 },
  )
  groupBlocks(doc, [gfxA, gfxB])
  doc.groups[0]!.name = 'Graphical'

  const cell = defineSymbol(doc, { name: 'Cell', width: 88, height: 56, ports: [] })
  addSymbolShape(doc, cell, { kind: 'rect', x: 6, y: 6, width: 76, height: 44 })
  const pinL = addSymbolPort(doc, cell, { name: 'in', side: 'left', t: 0.5 })!
  const pinR = addSymbolPort(doc, cell, { name: 'out', side: 'right', t: 0.5 })!

  const w1 = instantiateSymbol(doc, cell, { x: 320, y: 240 }, 'W1')!
  const w2 = instantiateSymbol(doc, cell, { x: 560, y: 240 }, 'W2')!
  const ext = instantiateSymbol(doc, cell, { x: 120, y: 400 }, 'Ext')!

  const port = (blockId: string, symbolPortId: string): string => {
    const hit = doc.ports.find((item) => item.blockId === blockId && item.symbolPortId === symbolPortId)
    if (!hit) throw new Error(`Missing port ${symbolPortId} on ${blockId}`)
    return hit.id
  }

  const w1Out = port(w1, pinR)
  const w2In = port(w2, pinL)
  const extOut = port(ext, pinR)
  const netBus = 'net_bus'
  doc.nets.push({ id: netBus, name: 'bus' })
  const jnc = createId('jnc')
  const jPt = { x: 460, y: 268 }
  doc.junctions.push({ id: jnc, netId: netBus, x: jPt.x, y: jPt.y })

  const w1Anchor = portAnchor(doc, w1Out)!
  wire(doc, 'seg_w1_j', netBus, [w1Anchor, jPt], { kind: 'port', portId: w1Out }, { kind: 'junction', junctionId: jnc })
  const w2Anchor = portAnchor(doc, w2In)!
  wire(doc, 'seg_j_w2', netBus, [jPt, w2Anchor], { kind: 'junction', junctionId: jnc }, { kind: 'port', portId: w2In })
  addNameLabel(doc, 'seg_w1_j', 0, 20, -10)

  const stubEnd = { x: jPt.x, y: jPt.y + 80 }
  wire(doc, 'seg_stub', netBus, [jPt, stubEnd], { kind: 'junction', junctionId: jnc }, { kind: 'free', x: stubEnd.x, y: stubEnd.y })

  const extAnchor = portAnchor(doc, extOut)!
  const w1In = port(w1, pinL)
  const w1InAnchor = portAnchor(doc, w1In)!
  const netExt = createId('net')
  doc.nets.push({ id: netExt, name: 'feed' })
  wire(doc, 'seg_ext', netExt, [extAnchor, w1InAnchor], { kind: 'port', portId: extOut }, { kind: 'port', portId: w1In })

  groupBlocks(doc, [w1, w2])
  const wired = doc.groups.find((group) => group.blockIds.includes(w1))!
  wired.name = 'Wired'

  return doc
}

/** Project fixture: G1/G2 sheet plus one hierarchical Counter instance (shared definition). */
export function g1g2AcceptanceProject(): DiagramProject {
  const sheet = g1g2AcceptanceSheet()
  let project = createProject('G1/G2 Acceptance', sheet)
  const rootId = project.rootDocumentId
  const root = documentById(project, rootId)
  if (!root) throw new Error('G1/G2 root is missing.')

  const symbolId = defineSymbol(root, {
    name: 'Counter',
    width: 120,
    height: 80,
    ports: [
      { id: 'pin_clk', name: 'clk', side: 'left', t: 0.35 },
      { id: 'pin_q', name: 'q', side: 'right', t: 0.5 },
    ],
  })
  const counter = addComponent(project, {
    name: 'Counter',
    description: 'Hierarchy probe for G1/G2 + H1a interoperability.',
    revision: 1,
    ports: [
      { id: 'ifp_clk', name: 'clk' },
      { id: 'ifp_q', name: 'q' },
    ],
    symbolId,
    bindings: [
      { interfacePortId: 'ifp_clk', symbolPortId: 'pin_clk' },
      { interfacePortId: 'ifp_q', symbolPortId: 'pin_q' },
    ],
    implementation: { kind: 'diagram', document: emptyDocument() },
  })
  if (!counter.ok) throw new Error(counter.message)
  project = counter.project
  const placed = instantiateComponent(project, rootId, counter.value.componentId, { x: 760, y: 400 }, 'U1')
  if (!placed.ok) throw new Error(placed.message)
  project = placed.project

  const childId = componentById(project, counter.value.componentId)?.implementation.documentId
  const child = childId ? documentById(project, childId) : null
  if (child) {
    child.blocks.push({ id: 'blk_child', name: 'Child', x: 40, y: 40, width: 100, height: 60 })
  }
  return project
}