/**
 * Resolve built-in marker catalog templates to explicit stroke/fill paints (D2).
 * SVG marker content cannot rely on currentColor: it follows the CSS `color` property,
 * not the referencing element's `stroke` / `stroke-opacity`.
 */

function escapeAttr(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function opacitySuffix(name: 'fill-opacity' | 'stroke-opacity', opacity: number): string {
  const o = Math.max(0, Math.min(1, opacity))
  if (o >= 1 - 1e-9) return ''
  return ` ${name}="${o}"`
}

/** Substitute currentColor in catalog SVG snippets with resolved line appearance. */
export function paintMarkerCatalogContent(content: string, stroke: string, strokeOpacity: number): string {
  const colour = escapeAttr(stroke)
  const fillOp = opacitySuffix('fill-opacity', strokeOpacity)
  const strokeOp = opacitySuffix('stroke-opacity', strokeOpacity)
  return content
    .replace(/fill="currentColor"/g, `fill="${colour}"${fillOp}`)
    .replace(/stroke="currentColor"/g, `stroke="${colour}"${strokeOp}`)
}