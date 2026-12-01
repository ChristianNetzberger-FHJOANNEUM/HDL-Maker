/** Deterministic micro-fixtures with independently chosen expected coordinates. */

import myTest1Json from '../../fixtures/reference/my-test1.json'
import myTest1M8Json from '../../fixtures/reference/my-test1-m8-hierarchical-boundary.json'
import opt4aJunctionWaypointJson from '../../fixtures/reference/my-test1-junction-waypoint-5block.json'
import { createProject, type DiagramProject } from '../core/component'
import { parseProject } from '../core/project'
import { parseDocument, serialize, type DiagramDocument } from '../core/document'
import { addPortAt, BLOCK_TEMPLATES, emptyDocument, placePort, placeTemplate, setBlockFields } from '../core/edit'
import { createId } from '../core/document'
import { moveBlock, pinLocal, portAnchor, refreshSegment } from '../core/geometry'
import { commitWire, createIndependentNet, stampUserFixedVertices } from '../core/nets'
import { setPortDirection } from '../core/edit'
import { sampleDocument } from '../core/sample'
import { captureTopology } from './correctness'

/** Independent targets — not derived from the post-gesture document when asserting. */
export const C2A_MOVE_TARGET = { x: 137, y: 88 } as const
export const C2A_RESIZE = { width: 140, height: 72 } as const
export const C2A_PORT_T = 0.25
/** Manual trunk bend in sampleDocument — must not move when blk_a is dragged. */
export const C2A_MANUAL_TRUNK_BEND_X = 350

export type TwoBlockStubFixture = {
  doc: DiagramDocument
  blockA: string
  blockB: string
  portA: string
  segmentA: string
  baselineTopology: ReturnType<typeof captureTopology>
  blockBBaseline: { x: number; y: number; width: number; height: number }
  expectedFreeAfterMove: { x: number; y: number }
}

export function twoBlockStubFixture(): TwoBlockStubFixture {
  const doc = emptyDocument()
  const blockA = placeTemplate(doc, BLOCK_TEMPLATES[1], false)
  const blockB = placeTemplate(doc, BLOCK_TEMPLATES[1], false)
  doc.blocks.find((item) => item.id === blockA)!.x = 40
  doc.blocks.find((item) => item.id === blockA)!.y = 60
  doc.blocks.find((item) => item.id === blockB)!.x = 260
  doc.blocks.find((item) => item.id === blockB)!.y = 60
  const portA = addPortAt(doc, blockA, 'right', 0.5) ?? ''
  const at = portAnchor(doc, portA)!
  const free = { x: at.x + 44, y: at.y + 12 }
  commitWire(doc, [at, free], { kind: 'port', portId: portA, point: at }, { kind: 'free', point: free })
  const segmentA = doc.segments[0]!.id
  const blockBBaseline = {
    x: 260,
    y: 60,
    width: doc.blocks.find((item) => item.id === blockB)!.width,
    height: doc.blocks.find((item) => item.id === blockB)!.height,
  }
  const expectedFreeAfterMove = { x: free.x + (C2A_MOVE_TARGET.x - 40), y: free.y + (C2A_MOVE_TARGET.y - 60) }
  return {
    doc,
    blockA,
    blockB,
    portA,
    segmentA,
    baselineTopology: captureTopology(doc),
    blockBBaseline,
    expectedFreeAfterMove,
  }
}

export function portMoveFixture(): {
  doc: DiagramDocument
  blockId: string
  portId: string
  expectedAnchor: { x: number; y: number }
} {
  const doc = emptyDocument()
  const blockId = placeTemplate(doc, BLOCK_TEMPLATES[1], false)
  const block = doc.blocks.find((item) => item.id === blockId)!
  block.x = 100
  block.y = 80
  const portId = addPortAt(doc, blockId, 'right', 0.5) ?? ''
  placePort(doc, portId, 'top', C2A_PORT_T)
  const local = pinLocal(block.width, block.height, 'top', C2A_PORT_T)
  const expectedAnchor = { x: block.x + local.x, y: block.y + local.y }
  return { doc, blockId, portId, expectedAnchor }
}

export function resizeFixture(): { doc: DiagramDocument; blockId: string } {
  const doc = emptyDocument()
  const blockId = placeTemplate(doc, BLOCK_TEMPLATES[1], false)
  const block = doc.blocks.find((item) => item.id === blockId)!
  block.x = 50
  block.y = 40
  setBlockFields(doc, blockId, C2A_RESIZE)
  return { doc, blockId }
}

export function manualTrunkBendFixture(): { doc: DiagramDocument; segmentId: string; blockId: string } {
  const doc = parseDocument(serialize(sampleDocument()))
  return { doc, segmentId: 'seg_link', blockId: 'blk_a' }
}

export const G3_ROOT_DOC_ID = 'doc_6d962db7135c' as const
export const G3_SEGMENT_ID = 'seg_442bf12a02f0' as const
export const G3_CONTROL_SEGMENT_ID = 'seg_dc1369eccc14' as const
export const G3_BLOCK_IDS = ['blk_904990958cf6', 'blk_ff67a0ca033a', 'blk_dbc1330f2f87'] as const
export const G3_CHILD_DOC_ID = 'doc_b783aec91bd7' as const

export function loadMyTest1Project(): DiagramProject {
  return parseProject(JSON.stringify(myTest1Json))
}

export const M8_CHILD_DOC_ID = 'doc_0ced95368a59' as const
export const M8_BOUNDARY_BLOCK_ID = 'blk_9e211ebef4a7' as const
export const M8_SEGMENT_ID = 'seg_a2ea8ab7a2c5' as const

export function loadMyTest1M8Project(): DiagramProject {
  return parseProject(JSON.stringify(myTest1M8Json))
}

export const OPT4A_ROOT_DOC_ID = 'doc_4150a2a5df70' as const
export const OPT4A_BLOCK_IDS = [
  'blk_4bdc81f2711b',
  'blk_536ee8718649',
  'blk_8e781fac9f8f',
  'blk_4df8ee0d3e72',
  'blk_077fbebbb5f1',
] as const

export function loadOpt4aJunctionWaypointProject(): DiagramProject {
  return parseProject(JSON.stringify(opt4aJunctionWaypointJson))
}

export function projectWithRootSheet(): { project: ReturnType<typeof createProject>; rootId: string } {
  const project = createProject('C2aCorrectness')
  return { project, rootId: project.rootDocumentId }
}

/** Independent coordinate — must survive refreshSegment normalisation. */
export const C2A_FIXED_BEND = { x: 142, y: 96 } as const
export const C2A_PROTECTED_FIXED_MIN = 4
const PROCESS_W = 200
const PROCESS_H = 120
const STUB_HOME = { x: 40, y: 70 } as const
const STUB_BEND_OFFSET = { x: 28, y: 18 } as const

export function independentStubBendAnchor(): { x: number; y: number } {
  const portLocalY = PROCESS_H * 0.5
  const anchorX = STUB_HOME.x + PROCESS_W
  const anchorY = STUB_HOME.y + portLocalY
  return { x: anchorX + STUB_BEND_OFFSET.x, y: anchorY + STUB_BEND_OFFSET.y }
}

export const C2A_PROTECTED_HOME = { x: 60, y: 50 } as const

export function protectedFixedBendFixture(): {
  doc: DiagramDocument
  segmentId: string
  outBlock: string
  inBlock: string
  inHome: { x: number; y: number }
  expectedFixed: readonly { x: number; y: number }[]
  survivesRefresh: boolean
} {
  const doc = emptyDocument()
  const outBlock = placeTemplate(doc, BLOCK_TEMPLATES[1], false)
  const inBlock = placeTemplate(doc, BLOCK_TEMPLATES[1], false)
  const inHome = { x: 220, y: 60 }
  doc.blocks.find((item) => item.id === outBlock)!.x = C2A_PROTECTED_HOME.x
  doc.blocks.find((item) => item.id === outBlock)!.y = C2A_PROTECTED_HOME.y
  doc.blocks.find((item) => item.id === inBlock)!.x = inHome.x
  doc.blocks.find((item) => item.id === inBlock)!.y = inHome.y
  const portOut = addPortAt(doc, outBlock, 'right', 0.5) ?? ''
  const portIn = addPortAt(doc, inBlock, 'left', 0.5) ?? ''
  setPortDirection(doc, portOut, 'out')
  setPortDirection(doc, portIn, 'in')
  const outAt = portAnchor(doc, portOut)!
  const inAt = portAnchor(doc, portIn)!
  const segmentId = createId('seg')
  const netId = createIndependentNet(doc, 'protected')
  doc.segments.push({
    id: segmentId,
    netId,
    routed: 'manual',
    start: { kind: 'port', portId: portOut },
    end: { kind: 'port', portId: portIn },
    points: [
      { ...outAt },
      { x: C2A_FIXED_BEND.x, y: C2A_FIXED_BEND.y, fixed: true },
      { x: C2A_FIXED_BEND.x, y: inAt.y - 20, fixed: true },
      { x: inAt.x - 20, y: inAt.y - 20, fixed: true },
      { x: inAt.x - 20, y: inAt.y, fixed: true },
      { ...inAt, fixed: true },
    ],
  })
  const seg = doc.segments[0]!
  const lenBefore = seg.points.length
  refreshSegment(doc, seg)
  const expectedFixed = [{ x: C2A_FIXED_BEND.x, y: C2A_FIXED_BEND.y }]
  return { doc, segmentId, outBlock, inBlock, inHome, expectedFixed, survivesRefresh: seg.points.length >= lenBefore - 1 }
}

export function fixedStubTranslateFixture(): {
  doc: DiagramDocument
  blockId: string
  segmentId: string
  fixedBeforeMove: { x: number; y: number }
  expectedFixedAfterMove: { x: number; y: number }
} {
  const doc = emptyDocument()
  const blockId = placeTemplate(doc, BLOCK_TEMPLATES[1], false)
  doc.blocks.find((item) => item.id === blockId)!.x = STUB_HOME.x
  doc.blocks.find((item) => item.id === blockId)!.y = STUB_HOME.y
  const portId = addPortAt(doc, blockId, 'right', 0.5) ?? ''
  const at = portAnchor(doc, portId)!
  const bend = independentStubBendAnchor()
  const free = { x: at.x + 70, y: at.y }
  commitWire(doc, [at, free], { kind: 'port', portId, point: at }, { kind: 'free', point: free })
  const segment = doc.segments[0]!
  segment.points.splice(1, 0, { x: bend.x, y: bend.y, fixed: true })
  const expectedFixedAfterMove = {
    x: bend.x + (C2A_MOVE_TARGET.x - STUB_HOME.x),
    y: bend.y + (C2A_MOVE_TARGET.y - STUB_HOME.y),
  }
  return { doc, blockId, segmentId: segment.id, fixedBeforeMove: bend, expectedFixedAfterMove }
}