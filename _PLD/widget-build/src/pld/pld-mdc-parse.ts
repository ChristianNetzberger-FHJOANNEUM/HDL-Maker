import MarkdownIt from 'markdown-it'
import { usePldMarkdownKatex } from './pld-markdown-katex'

export type MdcPart =
  | { kind: 'html'; html: string }
  | { kind: 'quiz-input'; index: number }
  | { kind: 'quiz-input-choose'; index: number }

const inlineDirective =
  /:(quiz-input-choose|quiz-input)\{([^}]*)\}/g

function parseIndex(attrs: string): number {
  const m = attrs.match(/index\s*=\s*["']?(\d+)["']?/)
  return m ? Number(m[1]) : 0
}

let md: MarkdownIt | null = null

function getMarkdownIt(): MarkdownIt {
  if (!md) {
    md = new MarkdownIt({
      html: false,
      linkify: true,
      breaks: true,
    })
    // KaTeX 0.16 HTML (see pld-markdown-katex.ts — avoid markdown-it-katex’s bundled KaTeX 0.6).
    usePldMarkdownKatex(md, { throwOnError: false })
  }
  return md
}

export function parseMdcValue(value: string): MdcPart[] {
  if (!value) return [{ kind: 'html', html: '' }]

  const parts: MdcPart[] = []
  let last = 0
  let match: RegExpExecArray | null
  const re = new RegExp(inlineDirective.source, 'g')
  while ((match = re.exec(value)) !== null) {
    const before = value.slice(last, match.index)
    if (before) {
      parts.push({ kind: 'html', html: getMarkdownIt().renderInline(before) })
    }
    const kind = match[1] === 'quiz-input-choose' ? 'quiz-input-choose' : 'quiz-input'
    parts.push({ kind, index: parseIndex(match[2]) } as MdcPart)
    last = match.index + match[0].length
  }
  const tail = value.slice(last)
  if (tail) {
    const renderer = getMarkdownIt()
    const block = /^\s*<[a-z]/i.test(renderer.render(tail)) ? renderer.render(tail) : renderer.renderInline(tail)
    parts.push({ kind: 'html', html: block })
  }
  if (parts.length === 0) {
    parts.push({ kind: 'html', html: getMarkdownIt().renderInline(value) })
  }
  return parts
}