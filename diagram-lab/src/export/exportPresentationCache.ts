/**
 * D5e — warm math / formatted layout caches for headless export (mirrors DiagramStage watchers).
 */
import { blockTextFormat } from '../core/edit'
import type { DiagramDocument } from '../core/document'
import { renderFormattedText, renderPlainDisplayText, type FormattedTextResult } from '../core/formattedTextRender'
import { labelText, labelTextFormat } from '../core/nets'
import { ensureMathEngine, renderMath, rewriteSvgIds, type MathRenderResult } from '../core/mathRender'
import { blockDisplayEm, blockDisplayTextAlign, labelDisplayEm, labelDisplayTextAlign, type TextAlign } from '../core/textTypography'

export type ExportPresentationCaches = {
  mathByBlock: Map<string, MathRenderResult>
  mathByLabel: Map<string, MathRenderResult>
  formattedByBlock: Map<string, FormattedTextResult>
  formattedByLabel: Map<string, FormattedTextResult>
  plainByBlock: Map<string, FormattedTextResult>
  plainByLabel: Map<string, FormattedTextResult>
}

export async function buildExportPresentationCaches(doc: DiagramDocument): Promise<ExportPresentationCaches> {
  await ensureMathEngine()
  const mathByBlock = new Map<string, MathRenderResult>()
  const mathByLabel = new Map<string, MathRenderResult>()
  const formattedByBlock = new Map<string, FormattedTextResult>()
  const formattedByLabel = new Map<string, FormattedTextResult>()
  const plainByBlock = new Map<string, FormattedTextResult>()
  const plainByLabel = new Map<string, FormattedTextResult>()

  const tasks: Promise<void>[] = []

  for (const block of doc.blocks) {
  const format = blockTextFormat(block)
    const text = typeof block.displayText === 'string' ? block.displayText : ''
    if (!text.trim() || block.showDisplayText === false) continue
    const em = blockDisplayEm(block)
    const align = blockDisplayTextAlign(block)
    if (format === 'latex') {
      tasks.push(
        renderMath(text, { em, display: false }).then((result) => {
          if (result.ok) {
            mathByBlock.set(block.id, {
              ...result,
              svg: rewriteSvgIds(result.svg, `blk${block.id}_`),
            })
          } else {
            mathByBlock.set(block.id, result)
          }
        }),
      )
    } else if (format === 'markdown') {
      tasks.push(
        renderFormattedText(text, { em, align, idPrefix: `blk${block.id}_` }).then((result) => {
          formattedByBlock.set(block.id, result)
        }),
      )
    } else {
      const color = typeof block.style?.text === 'string' && block.style.text.length > 0 ? block.style.text : undefined
      tasks.push(
        renderPlainDisplayText(text, { em, align, color, idPrefix: `bpl${block.id}_` }).then((result) => {
          plainByBlock.set(block.id, result)
        }),
      )
    }
  }

  for (const label of doc.labels) {
    if (label.visible === false) continue
    const text = labelText(doc, label)
    if (!text.trim()) continue
    const format = labelTextFormat(label)
    const em = labelDisplayEm(label)
    const align = labelDisplayTextAlign(label)
    if (format === 'latex') {
      tasks.push(
        renderMath(text, { em, display: false }).then((result) => {
          if (result.ok) {
            mathByLabel.set(label.id, {
              ...result,
              svg: rewriteSvgIds(result.svg, `lbl${label.id}_`),
            })
          } else {
            mathByLabel.set(label.id, result)
          }
        }),
      )
    } else if (format === 'markdown') {
      tasks.push(
        renderFormattedText(text, { em, align, idPrefix: `lbl${label.id}_` }).then((result) => {
          formattedByLabel.set(label.id, result)
        }),
      )
    } else {
      tasks.push(
        renderPlainDisplayText(text, { em, align, idPrefix: `lpl${label.id}_` }).then((result) => {
          plainByLabel.set(label.id, result)
        }),
      )
    }
  }

  await Promise.all(tasks)
  return { mathByBlock, mathByLabel, formattedByBlock, formattedByLabel, plainByBlock, plainByLabel }
}

export type { TextAlign }