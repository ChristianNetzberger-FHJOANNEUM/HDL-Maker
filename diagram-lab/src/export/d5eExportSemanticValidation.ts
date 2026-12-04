/**
 * D5e — semantic export checks (beyond XML structure). Usable headless on SVG text + in browser.
 */
import type { DiagramDocument } from '../core/document'
import { blockTextFormat } from '../core/edit'
import { parseProject } from '../core/project'
import { documentById } from '../core/component'

export type SemanticIssue = { code: string; message: string }

/** Stripped MathJax: inner paths without enclosing host <svg viewBox>. */
export function findStrippedMathHostPattern(svg: string): SemanticIssue | null {
  if (
    /<g transform="translate\([^)]+\)"><g transform="translate\(-[\d.]+,-[\d.]+\)"><g[^>]*(?:stroke|fill)="currentColor"/.test(
      svg,
    )
  ) {
    return {
      code: 'stripped-math-host',
      message: 'Math/layout fragment missing nested <svg> viewBox (oversized glyph risk)',
    }
  }
  return null
}

export function findDuplicateSvgIds(svg: string): SemanticIssue[] {
  const issues: SemanticIssue[] = []
  const seen = new Map<string, number>()
  for (const match of svg.matchAll(/\bid="([^"]+)"/g)) {
    const id = match[1]
    if (!id) continue
    seen.set(id, (seen.get(id) ?? 0) + 1)
  }
  for (const [id, count] of seen) {
    if (count > 1) issues.push({ code: 'duplicate-id', message: `Duplicate id="${id}" (${count}x)` })
  }
  return issues
}

function blockGroupChunk(svg: string, blockId: string): string | null {
  const marker = `data-block-id="${blockId}"`
  const start = svg.indexOf(marker)
  if (start < 0) return null
  const open = svg.lastIndexOf('<g ', start)
  if (open < 0) return null
  const nextBlock = svg.indexOf('data-block-id=', start + marker.length)
  const layerEnd = svg.indexOf('<g data-layer="wires">', start)
  const end = [nextBlock, layerEnd].filter((i) => i > start).sort((a, b) => a - b)[0] ?? svg.length
  return svg.slice(open, end)
}

export function validateBlockDisplayTextInSvg(doc: DiagramDocument, svg: string): SemanticIssue[] {
  const issues: SemanticIssue[] = []
  for (const block of doc.blocks) {
    if (block.showDisplayText === false) continue
    const text = typeof block.displayText === 'string' ? block.displayText.trim() : ''
    if (!text) continue
    const format = blockTextFormat(block)
    const chunk = blockGroupChunk(svg, block.id)
    if (!chunk) {
      issues.push({ code: 'missing-block-group', message: `Block ${block.id} group not found` })
      continue
    }
    if (format === 'plain') {
      if (!chunk.includes(text)) {
        issues.push({ code: 'missing-display-text', message: `Block ${block.name || block.id}: plain display "${text}" not in export` })
      }
    } else if (format === 'latex') {
      if (!chunk.includes('data-mml-node') && !chunk.includes('mjx')) {
        issues.push({
          code: 'missing-display-math',
          message: `Block ${block.name || block.id}: LaTeX display not serialized`,
        })
      }
    } else if (!chunk.includes('<svg') && !chunk.includes('formatted-text')) {
      issues.push({
        code: 'missing-display-markdown',
        message: `Block ${block.name || block.id}: markdown display not serialized`,
      })
    }
    const face = chunk.indexOf('symbol-face')
    const hostSvg = chunk.indexOf('<svg')
    if (face >= 0 && hostSvg >= 0 && hostSvg < face) {
      issues.push({
        code: 'display-under-symbol',
        message: `Block ${block.name || block.id}: display painted under symbol face (hidden text)`,
      })
    }
  }
  return issues
}

export function validateExportSvgSemantics(doc: DiagramDocument, svg: string): SemanticIssue[] {
  const issues: SemanticIssue[] = []
  const stripped = findStrippedMathHostPattern(svg)
  if (stripped) issues.push(stripped)
  issues.push(...findDuplicateSvgIds(svg))
  issues.push(...validateBlockDisplayTextInSvg(doc, svg))
  return issues
}

export function validateExportProjectJson(
  projectJson: string,
  svg: string,
  documentId?: string,
): SemanticIssue[] {
  const project = parseProject(projectJson)
  const doc = documentById(project, documentId ?? project.rootDocumentId)
  if (!doc) return [{ code: 'no-root-doc', message: 'Project has no root document' }]
  return validateExportSvgSemantics(doc, svg)
}

/** Fix3 artwork sheet — structural expectations beyond generic semantics. */
export function validateFix3ArtworkExport(svg: string): SemanticIssue[] {
  const issues: SemanticIssue[] = []
  if (!svg.includes('data:image/png;base64,')) {
    issues.push({ code: 'fix3-missing-png', message: 'Embedded PNG data URL not found in export' })
  }
  if (!svg.includes('data:image/jpeg;base64,')) {
    issues.push({ code: 'fix3-missing-jpeg', message: 'Embedded JPEG data URL not found in export' })
  }
  if (!svg.includes('data:image/svg+xml;base64,')) {
    issues.push({ code: 'fix3-missing-svg', message: 'Embedded SVG plot data URL not found in export' })
  }
  const plotImages = svg.match(/data:image\/svg\+xml;base64,/g)
  if (!plotImages || plotImages.length < 2) {
    issues.push({
      code: 'fix3-repeated-svg',
      message: 'Expected two embedded SVG artwork instances (duplicate-ID regression)',
    })
  }
  if (!svg.includes('data-layer="ink"') || !svg.includes('ink-stroke')) {
    issues.push({ code: 'fix3-missing-ink', message: 'Freehand ink layer not serialized' })
  }
  const vb = /viewBox="(-?[\d.]+)\s+(-?[\d.]+)\s+([\d.]+)\s+([\d.]+)"/.exec(svg)
  if (vb) {
    const vx = Number(vb[1])
    if (!(vx < 0)) issues.push({ code: 'fix3-viewbox-negative', message: `viewBox x=${vx} should include negative coordinates` })
  } else {
    issues.push({ code: 'fix3-viewbox', message: 'viewBox missing for bounds check' })
  }
  return issues
}

/** Browser-only: flag MathJax paths whose user-space bbox is implausibly large for diagram coordinates. */
export type OversizedPathReport = { count: number; maxWidth: number; maxHeight: number; samples: string[] }

export function oversizedPathThreshold(doc: DiagramDocument): number {
  const maxDim = Math.max(
    ...doc.blocks.map((b) => Math.max(b.width, b.height)),
    120,
  )
  return Math.max(80, maxDim * 1.25)
}