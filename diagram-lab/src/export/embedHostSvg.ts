/**
 * Embed self-contained host fragments (nested <svg> from math/formatted layout)
 * without stripping viewBox — required for MathJax glyph coordinate systems.
 */
import { PRESENTATION_THEME } from './presentationTheme'

export function inlinePublicationColors(svg: string): string {
  return svg.replace(/currentColor/g, PRESENTATION_THEME.textPrimary)
}

/**
 * Vertical offset for a nested host `<svg y="-ascent" height="h">`:
 * ink centre is at `translateY + (-ascent + h/2)`; set equal to block centre Y.
 */
export function blockHostCenterTranslateY(centerY: number, layoutHeight: number, ascent: number): number {
  return centerY + ascent - layoutHeight / 2
}

/** Block display: centre full layout bounds (prose + math), preserving offsets via caller centre. */
export function embedCenteredHostFragment(
  fragment: string,
  centerX: number,
  centerY: number,
  layoutWidth: number,
  layoutHeight: number,
  ascent: number,
): string {
  const body = inlinePublicationColors(fragment.trim())
  if (!body) return ''
  const ox = centerX - layoutWidth / 2
  const oy = blockHostCenterTranslateY(centerY, layoutHeight, ascent)
  return `<g transform="translate(${ox},${oy})">${body}</g>`
}

/** Wire/block labels: anchor at (anchorX + anchorDx, anchorY). */
export function embedAnchoredHostFragment(
  fragment: string,
  anchorX: number,
  anchorY: number,
  anchorDx: number,
): string {
  const body = inlinePublicationColors(fragment.trim())
  if (!body) return ''
  return `<g transform="translate(${anchorX + anchorDx},${anchorY})">${body}</g>`
}