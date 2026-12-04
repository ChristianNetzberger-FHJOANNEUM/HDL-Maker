/**
 * D5e — explicit export diagnostics (no silent omission of known gaps).
 */
import type { DiagramProject } from '../core/component'
import { componentById } from '../core/component'
import type { DiagramDocument, ImageAsset } from '../core/document'

export type ExportDiagnostic = {
  code: string
  message: string
  severity: 'warning' | 'info'
}

const STATIC_EXPORT_IMPLEMENTATION = new Set(['none', 'diagram'])

function blockSymbol(doc: DiagramDocument, blockId: string) {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block?.symbolId) return null
  return doc.symbols.find((item) => item.id === block.symbolId) ?? null
}

function assetById(assets: ImageAsset[], id: string): ImageAsset | undefined {
  return assets.find((item) => item.id === id)
}

export function collectSheetExportDiagnostics(
  doc: DiagramDocument,
  project: DiagramProject | null,
): ExportDiagnostic[] {
  const diagnostics: ExportDiagnostic[] = []

  for (const block of doc.blocks) {
    if (!block.componentId || !project) continue
    const component = componentById(project, block.componentId)
    if (!component) {
      diagnostics.push({
        code: 'missing-component',
        severity: 'warning',
        message: `Block “${block.name || block.id}” references a missing component; only geometry is exported.`,
      })
      continue
    }
    if (!STATIC_EXPORT_IMPLEMENTATION.has(component.implementation.kind)) {
      diagnostics.push({
        code: 'unsupported-implementation',
        severity: 'warning',
        message: `Block “${block.name || block.id}” (${component.name}) uses implementation “${component.implementation.kind}”; static export shows the symbol only, not interactive media or foreign runtimes.`,
      })
    } else if (component.implementation.kind === 'diagram' && component.implementation.documentId) {
      diagnostics.push({
        code: 'hierarchical-sheet',
        severity: 'info',
        message: `Block “${block.name || block.id}” links to child sheet ${component.implementation.documentId}; export includes this sheet only unless a child document is selected.`,
      })
    }
  }

  for (const block of doc.blocks) {
    const symbol = blockSymbol(doc, block.id)
    if (!symbol) continue
    for (const shape of symbol.shapes) {
      if (shape.kind !== 'image' || !shape.assetId) continue
      const asset = assetById(doc.assets, shape.assetId)
      if (!asset) {
        diagnostics.push({
          code: 'missing-image-asset',
          severity: 'warning',
          message: `Block “${block.name || block.id}”: missing image asset ${shape.assetId} (placeholder rectangle in export).`,
        })
      }
    }
  }

  if (doc.strokes.length > 0) {
    diagnostics.push({
      code: 'ink-strokes',
      severity: 'info',
      message: `${doc.strokes.length} freehand stroke(s) serialized as filled paths.`,
    })
  }

  return diagnostics
}