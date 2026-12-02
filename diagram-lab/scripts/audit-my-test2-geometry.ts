/** Read-only geometry audit for my-test2.json (investigation). */
import { readFileSync } from 'node:fs'
import { documentById } from '../src/core/component'
import { endpointPoint, portAnchor } from '../src/core/geometry'
import { parseProject } from '../src/core/project'

const path = process.env.MY_TEST2_JSON ?? 'C:\\Users\\net\\Downloads\\my-test2.json'
const project = parseProject(readFileSync(path, 'utf8'))
const doc = documentById(project, project.rootDocumentId)!

console.log(
  JSON.stringify(
    {
      counts: {
        blocks: doc.blocks.length,
        ports: doc.ports.length,
        segments: doc.segments.length,
        nets: doc.nets.length,
        junctions: doc.junctions.length,
        documents: project.documents.length,
      },
      findingA: (() => {
        const seg = doc.segments.find((s) => s.id === 'seg_6cb5c15e1738')
        if (!seg || seg.end.kind !== 'port') return null
        const anchor = portAnchor(doc, seg.end.portId)
        const last = seg.points[seg.points.length - 1]!
        return {
          segmentId: seg.id,
          portId: seg.end.portId,
          anchor,
          savedEndpoint: last,
          deltaY: anchor ? last.y - anchor.y : null,
        }
      })(),
      findingB: (() => {
        const seg = doc.segments.find((s) => s.id === 'seg_2f5be285e404')
        if (!seg || seg.points.length < 7) return null
        const p5 = seg.points[5]!
        const p6 = seg.points[6]!
        return {
          segmentId: seg.id,
          p5,
          p6,
          dx: p6.x - p5.x,
          dy: p6.y - p5.y,
        }
      })(),
      endpointMisalignmentsTol0_02: (() => {
        let n = 0
        const details: { segmentId: string; end: string; delta: number }[] = []
        for (const seg of doc.segments) {
          const start = endpointPoint(doc, seg.start)
          const end = endpointPoint(doc, seg.end)
          const p0 = seg.points[0]!
          const pN = seg.points[seg.points.length - 1]!
          if (start) {
            const d = Math.hypot(start.x - p0.x, start.y - p0.y)
            if (d > 0.02) {
              n += 1
              details.push({ segmentId: seg.id, end: 'start', delta: d })
            }
          }
          if (end) {
            const d = Math.hypot(end.x - pN.x, end.y - pN.y)
            if (d > 0.02) {
              n += 1
              details.push({ segmentId: seg.id, end: 'end', delta: d })
            }
          }
        }
        return { count: n, details }
      })(),
    },
    null,
    2,
  ),
)