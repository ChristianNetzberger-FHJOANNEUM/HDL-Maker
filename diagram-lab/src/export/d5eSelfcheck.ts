/**
 * D5e.1 — headless export regression (no Playwright).
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../core/component'
import { emptyDocument } from '../core/edit'
import { parseDocument, serialize } from '../core/document'
import { diagramPortMarkerVisibility } from '../core/portMarkerVisibility'
import { parseProject, serializeProject } from '../core/project'
import { blockHostCenterTranslateY } from './embedHostSvg'
import {
  validateExportSvgSemantics,
  validateFix3ArtworkExport,
} from './d5eExportSemanticValidation'
import { generalProject, signalProject } from '../core/references'
import { D5E_FIX3_CHILD_DOCUMENT_ID, buildD5eFix3ArtworkProject } from './d5eFix3ArtworkFixture'
import { exportSheetSvg } from './sheetSvgExport'

type Check = (ok: boolean, message: string) => void

function assertStructural(svg: string, label: string): void {
  if (svg.includes('foreignObject')) throw new Error(`${label}: foreignObject`)
  if (/<script[\s>]/i.test(svg)) throw new Error(`${label}: script`)
  if (/\bhref\s*=\s*["'](?!#|data:)/i.test(svg)) throw new Error(`${label}: external href`)
  if (!/viewBox="[^"]+"/.test(svg)) throw new Error(`${label}: missing viewBox`)
  if (svg.includes('class="hit"')) throw new Error(`${label}: hit geometry`)
}

export async function runD5eSelfcheck(check: Check): Promise<void> {
  const repo = join(dirname(fileURLToPath(import.meta.url)), '../../..')
  const senderJson = join(repo, 'docs/examples/a2-bpsk-demonstrator-2-sender.diagram.json')
  const raw = readFileSync(senderJson, 'utf8')
  const project = parseProject(raw)
  const doc = documentById(project, project.rootDocumentId)
  check(Boolean(doc), 'D5e: BPSK sender root document')
  if (!doc) return

  const before = serializeProject(project)
  const a = await exportSheetSvg(doc, project, { padding: 20, background: 'white', idPrefix: 'd5eTest' })
  const after = serializeProject(project)
  check(before === after, 'D5e: export does not mutate project')
  const b = await exportSheetSvg(doc, project, { padding: 20, background: 'white', idPrefix: 'd5eTest' })
  check(a.svg === b.svg, 'D5e: repeated export is deterministic')

  assertStructural(a.svg, 'BPSK sender')
  const semantic = validateExportSvgSemantics(doc, a.svg)
  check(semantic.length === 0, `D5e: BPSK semantic (${semantic.map((i) => i.code).join(', ')})`)
  check(blockHostCenterTranslateY(100, 20, 8) === 98, 'D5e: vertical host center translate')
  check(a.svg.includes('<polyline') && a.svg.includes('stroke="#243140"'), 'D5e: wires have inline stroke')
  check(!a.svg.includes('foreignObject'), 'D5e: no foreignObject')
  check(
    !/<g transform="translate\([^)]+\)"><g transform="translate\(-[\d.]+,-[\d.]+\)"><g[^>]*(?:stroke|fill)="currentColor"/.test(a.svg),
    'D5e: no stripped math host',
  )
  check(a.viewBox.width > 100 && a.viewBox.height > 50, 'D5e: finite viewBox')
  check(a.svg.includes('Bit Source') && a.svg.includes('Mapper'), 'D5e: BPSK plain display texts present')

  const empty = emptyDocument()
  const emptyOut = await exportSheetSvg(empty, null, { padding: 10, background: 'white' })
  check(emptyOut.viewBox.width >= 200, 'D5e: empty sheet default bounds')
  assertStructural(emptyOut.svg, 'empty sheet')

  const vis = diagramPortMarkerVisibility(doc)
  if (vis === 'interactive' || vis === 'hidden') {
    check(!a.svg.includes('port-mark'), 'D5e: publication export hides interactive port markers')
  }

  const fix1Dir = join(repo, 'diagram-lab/fixtures/d5e-fix1')
  for (const file of [
    'plain-display-text.diagram.json',
    'mixer-times.diagram.json',
    'markdown-plain-plus-math.diagram.json',
  ]) {
    const path = join(fix1Dir, file)
    if (!existsSync(path)) continue
    const p = parseProject(readFileSync(path, 'utf8'))
    const d = documentById(p, p.rootDocumentId)
    if (!d) continue
    const out = await exportSheetSvg(d, p, { idPrefix: `fx_${file}` })
    const issues = validateExportSvgSemantics(d, out.svg)
    check(issues.length === 0, `D5e fixture ${file} semantic`)
  }

  const fix3Project = buildD5eFix3ArtworkProject()
  const fix3Root = documentById(fix3Project, fix3Project.rootDocumentId)
  check(Boolean(fix3Root), 'D5e-F3: artwork fixture root')
  if (fix3Root) {
    const fix3Out = await exportSheetSvg(fix3Root, fix3Project, { idPrefix: 'd5eFix3' })
    assertStructural(fix3Out.svg, 'Fix3 artwork')
    const sem = [...validateExportSvgSemantics(fix3Root, fix3Out.svg), ...validateFix3ArtworkExport(fix3Out.svg)]
    check(sem.length === 0, `D5e-F3: artwork semantic (${sem.map((i) => i.code).join(', ')})`)
    check(fix3Out.viewBox.x < 0, 'D5e-F3: export bounds include negative x')
    check(
      fix3Out.diagnostics.some((d) => d.code === 'ink-strokes'),
      'D5e-F3: ink export diagnostic',
    )
    const child = documentById(fix3Project, D5E_FIX3_CHILD_DOCUMENT_ID)
    check(Boolean(child), 'D5e-F3: child document present')
    if (child) {
      const childOut = await exportSheetSvg(child, fix3Project, { idPrefix: 'd5eFix3Child' })
      assertStructural(childOut.svg, 'Fix3 child sheet')
      check(childOut.svg.includes('Inner') || childOut.svg.includes('Probe'), 'D5e-F3: child sheet content exported')
    }
  }

  const fix3Path = join(repo, 'diagram-lab/fixtures/d5e-fix3/artwork-completeness.diagram.json')
  if (existsSync(fix3Path)) {
    const fp = parseProject(readFileSync(fix3Path, 'utf8'))
    const fd = documentById(fp, fp.rootDocumentId)
    if (fd) {
      const fout = await exportSheetSvg(fd, fp, { idPrefix: 'd5eFix3File' })
      const issues = [...validateExportSvgSemantics(fd, fout.svg), ...validateFix3ArtworkExport(fout.svg)]
      check(issues.length === 0, 'D5e-F3: on-disk fixture export')
    }
  }

  const e2MissingPath = join(repo, 'diagram-lab/fixtures/d5e-e2/missing-artwork-asset.diagram.json')
  if (existsSync(e2MissingPath)) {
    const missingDoc = parseDocument(readFileSync(e2MissingPath, 'utf8'))
    const beforeMissing = serialize(missingDoc)
    const missingOut = await exportSheetSvg(missingDoc, null, { idPrefix: 'd5eE2Missing' })
    check(serialize(missingDoc) === beforeMissing, 'D5e-E2-09: missing-asset export does not mutate document')
    const missDiag = missingOut.diagnostics.filter((item) => item.code === 'missing-image-asset')
    check(missDiag.length === 1, 'D5e-E2-09: missing-image-asset diagnostic')
    check(
      missDiag[0]?.message.includes('ast_does_not_exist'),
      'D5e-E2-09: diagnostic names missing asset id',
    )
    const editorStyleWarnings = missingOut.diagnostics.filter((item) => item.severity === 'warning')
    check(
      editorStyleWarnings.length === missDiag.length,
      'D5e-E2-09: editor status uses export warning diagnostics',
    )
  }

  for (const [label, factory] of [
    ['signal', signalProject],
    ['general', generalProject],
  ] as const) {
    const p = factory()
    const d = documentById(p, p.rootDocumentId)
    if (!d) continue
    const out = await exportSheetSvg(d, p, { idPrefix: `d5eRef_${label}` })
    assertStructural(out.svg, `reference ${label}`)
    if (label === 'general') {
      check(out.svg.includes('data-layer="ink"'), 'D5e-F3: general reference ink rendered')
    }
    if (label === 'signal') {
      check(out.svg.includes('data:image/png;base64,'), 'D5e-F3: signal reference PNG rendered')
    }
  }
}