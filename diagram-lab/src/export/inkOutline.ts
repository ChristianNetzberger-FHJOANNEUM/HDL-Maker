/**
 * Freehand stroke outlines — same algorithm as DiagramStage (perfect-freehand).
 */
import { getStroke } from 'perfect-freehand'
import type { Point } from '../core/document'

export type InkPoint = Point & { pressure?: number }

export function inkStrokePath(points: InkPoint[], size: number): string {
  const stroke = getStroke(
    points.map((point) => [point.x, point.y, point.pressure ?? 0.5]),
    { size, thinning: 0.5, smoothing: 0.6, streamline: 0.4 },
  )
  if (stroke.length === 0) return ''
  const commands = stroke.reduce<Array<string | number>>((path, [x0, y0], index, all) => {
    const [x1, y1] = all[(index + 1) % all.length]
    path.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
    return path
  }, ['M', ...stroke[0], 'Q'])
  commands.push('Z')
  return commands.join(' ')
}