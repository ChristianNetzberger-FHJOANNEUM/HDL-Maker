import type { Block, BlockStyle, DiagramDocument, StrokePattern } from '../document'
import { resetBlockStyle, setBlockStyle } from '../edit'
import { type AppearanceScalar, scalarUniformValue, uniformScalar } from './appearanceScalar'

export const DEFAULT_BLOCK_FILL_PICKER = '#ffffff'
export const DEFAULT_BLOCK_STROKE_PICKER = '#243140'
export const DEFAULT_BLOCK_TEXT_PICKER = '#1c2430'
export const DEFAULT_BLOCK_STROKE_WIDTH = 1.5
export const BLOCK_FILL_PRESETS = ['#cfe8ff', '#d8f0d8', '#fff4cc', '#f0d4d4'] as const

export type BlockAppearanceView = {
  fillColour: AppearanceScalar<string>
  fillTransparent: AppearanceScalar<boolean>
  fillOpacity: AppearanceScalar<number>
  strokeColour: AppearanceScalar<string>
  strokeOpacity: AppearanceScalar<number>
  strokeWidth: AppearanceScalar<number>
  strokePattern: AppearanceScalar<StrokePattern>
  textColour: AppearanceScalar<string>
}

function blockFillPicker(block: Block): string {
  if (block.style?.fillTransparent) return DEFAULT_BLOCK_FILL_PICKER
  return typeof block.style?.fill === 'string' && block.style.fill.length > 0
    ? block.style.fill
    : DEFAULT_BLOCK_FILL_PICKER
}

function blockStrokePicker(block: Block): string {
  return typeof block.style?.stroke === 'string' && block.style.stroke.length > 0
    ? block.style.stroke
    : DEFAULT_BLOCK_STROKE_PICKER
}

function blockTextPicker(block: Block): string {
  return typeof block.style?.text === 'string' && block.style.text.length > 0
    ? block.style.text
    : DEFAULT_BLOCK_TEXT_PICKER
}

function blockFillOpacity(block: Block): number {
  const o = block.style?.fillOpacity
  return typeof o === 'number' ? o : 1
}

function blockStrokeOpacity(block: Block): number {
  const o = block.style?.strokeOpacity
  return typeof o === 'number' ? o : 1
}

function blockStrokeWidth(block: Block): number {
  return typeof block.style?.strokeWidth === 'number' && block.style.strokeWidth > 0
    ? block.style.strokeWidth
    : DEFAULT_BLOCK_STROKE_WIDTH
}

function blockStrokePattern(block: Block): StrokePattern {
  return block.style?.strokePattern ?? 'solid'
}

export function buildBlockAppearanceView(blocks: readonly Block[]): BlockAppearanceView {
  return {
    fillColour: uniformScalar(
      blocks.map((b) => blockFillPicker(b)),
      (a, b) => a.toLowerCase() === b.toLowerCase(),
    ),
    fillTransparent: uniformScalar(
      blocks.map((b) => b.style?.fillTransparent === true),
      (a, b) => a === b,
    ),
    fillOpacity: uniformScalar(
      blocks.map((b) => blockFillOpacity(b)),
      (a, b) => Math.abs(a - b) < 0.0005,
    ),
    strokeColour: uniformScalar(
      blocks.map((b) => blockStrokePicker(b)),
      (a, b) => a.toLowerCase() === b.toLowerCase(),
    ),
    strokeOpacity: uniformScalar(
      blocks.map((b) => blockStrokeOpacity(b)),
      (a, b) => Math.abs(a - b) < 0.0005,
    ),
    strokeWidth: uniformScalar(
      blocks.map((b) => blockStrokeWidth(b)),
      (a, b) => Math.abs(a - b) < 0.01,
    ),
    strokePattern: uniformScalar(
      blocks.map((b) => blockStrokePattern(b)),
      (a, b) => a === b,
    ),
    textColour: uniformScalar(
      blocks.map((b) => blockTextPicker(b)),
      (a, b) => a.toLowerCase() === b.toLowerCase(),
    ),
  }
}

export { scalarUniformValue }

export function overlayBlockLiveOpacityPreview(
  style: BlockStyle | null | undefined,
  fillLive: number | undefined,
  strokeLive: number | undefined,
): BlockStyle | null | undefined {
  if (fillLive === undefined && strokeLive === undefined) return style
  const merged: BlockStyle = { ...(style ?? {}) }
  if (fillLive !== undefined) merged.fillOpacity = fillLive
  if (strokeLive !== undefined) merged.strokeOpacity = strokeLive
  return merged
}

export function applyBlockFillColour(doc: DiagramDocument, blockIds: readonly string[], colour: string): void {
  for (const id of blockIds) setBlockStyle(doc, id, { fill: colour, fillTransparent: false })
}

export function applyBlockFillTransparent(doc: DiagramDocument, blockIds: readonly string[], transparent: boolean): void {
  for (const id of blockIds) setBlockStyle(doc, id, { fillTransparent: transparent })
}

export function applyBlockFillOpacity(doc: DiagramDocument, blockIds: readonly string[], opacity: number): void {
  for (const id of blockIds) setBlockStyle(doc, id, { fillOpacity: opacity })
}

export function applyBlockStrokeColour(doc: DiagramDocument, blockIds: readonly string[], colour: string): void {
  for (const id of blockIds) setBlockStyle(doc, id, { stroke: colour })
}

export function applyBlockStrokeOpacity(doc: DiagramDocument, blockIds: readonly string[], opacity: number): void {
  for (const id of blockIds) setBlockStyle(doc, id, { strokeOpacity: opacity })
}

export function applyBlockStrokeWidth(doc: DiagramDocument, blockIds: readonly string[], width: number): void {
  for (const id of blockIds) setBlockStyle(doc, id, { strokeWidth: width })
}

export function applyBlockStrokePattern(doc: DiagramDocument, blockIds: readonly string[], pattern: StrokePattern): void {
  for (const id of blockIds) setBlockStyle(doc, id, { strokePattern: pattern })
}

export function applyBlockTextColour(doc: DiagramDocument, blockIds: readonly string[], colour: string): void {
  for (const id of blockIds) setBlockStyle(doc, id, { text: colour })
}

export function applyBlockAppearanceReset(doc: DiagramDocument, blockIds: readonly string[]): void {
  for (const id of blockIds) resetBlockStyle(doc, id)
}