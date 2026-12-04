/**
 * Inline/block $…$ / $$…$$ math for PldMdc — same rules as markdown-it-katex,
 * but uses project KaTeX 0.16 (markdown-it-katex bundles KaTeX 0.6 without \\operatorname).
 */
import type MarkdownIt from 'markdown-it'
import katex from 'katex'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MdState = any

function isValidDelim(state: MdState, pos: number) {
  const max = state.posMax
  const prevChar = pos > 0 ? state.src.charCodeAt(pos - 1) : -1
  const nextChar = pos + 1 <= max ? state.src.charCodeAt(pos + 1) : -1
  let canOpen = true
  let canClose = true
  if (prevChar === 0x20 || prevChar === 0x09 || (nextChar >= 0x30 && nextChar <= 0x39)) {
    canClose = false
  }
  if (nextChar === 0x20 || nextChar === 0x09) {
    canOpen = false
  }
  return { canOpen, canClose }
}

function mathInline(state: MdState, silent: boolean) {
  if (state.src[state.pos] !== '$') return false

  const res = isValidDelim(state, state.pos)
  if (!res.canOpen) {
    if (!silent) state.pending += '$'
    state.pos += 1
    return true
  }

  const start = state.pos + 1
  let match = start
  while ((match = state.src.indexOf('$', match)) !== -1) {
    let pos = match - 1
    while (state.src[pos] === '\\') pos -= 1
    if ((match - pos) % 2 === 1) break
    match += 1
  }

  if (match === -1) {
    if (!silent) state.pending += '$'
    state.pos = start
    return true
  }

  if (match - start === 0) {
    if (!silent) state.pending += '$$'
    state.pos = start + 1
    return true
  }

  const close = isValidDelim(state, match)
  if (!close.canClose) {
    if (!silent) state.pending += '$'
    state.pos = start
    return true
  }

  if (!silent) {
    const token = state.push('math_inline', 'math', 0)
    token.markup = '$'
    token.content = state.src.slice(start, match)
  }

  state.pos = match + 1
  return true
}

function mathBlock(state: MdState, start: number, end: number, silent: boolean) {
  let pos = state.bMarks[start] + state.tShift[start]
  const max = state.eMarks[start]
  if (pos + 2 > max) return false
  if (state.src.slice(pos, pos + 2) !== '$$') return false

  pos += 2
  let firstLine = state.src.slice(pos, max)
  if (silent) return true

  let found = false
  if (firstLine.trim().slice(-2) === '$$') {
    firstLine = firstLine.trim().slice(0, -2)
    found = true
  }

  let next = start
  let lastLine = ''
  for (; !found; ) {
    next += 1
    if (next >= end) break
    pos = state.bMarks[next] + state.tShift[next]
    const eMax = state.eMarks[next]
    if (pos < eMax && state.tShift[next] < state.blkIndent) break
    if (state.src.slice(pos, eMax).trim().slice(-2) === '$$') {
      const lastPos = state.src.slice(0, eMax).lastIndexOf('$$')
      lastLine = state.src.slice(pos, lastPos)
      found = true
    }
  }

  state.line = next + 1
  const token = state.push('math_block', 'math', 0)
  token.block = true
  token.content =
    (firstLine && firstLine.trim() ? firstLine + '\n' : '') +
    state.getLines(start + 1, next, state.tShift[start], true) +
    (lastLine && lastLine.trim() ? lastLine : '')
  token.map = [start, state.line]
  token.markup = '$$'
  return true
}

export type PldKatexOptions = {
  throwOnError?: boolean
}

export function usePldMarkdownKatex(md: MarkdownIt, options: PldKatexOptions = {}) {
  const throwOnError = options.throwOnError ?? false

  const renderInline = (latex: string) =>
    katex.renderToString(latex, { displayMode: false, throwOnError })

  const renderBlock = (latex: string) =>
    katex.renderToString(latex, { displayMode: true, throwOnError })

  md.inline.ruler.after('escape', 'math_inline', mathInline)
  md.block.ruler.after('blockquote', 'math_block', mathBlock, {
    alt: ['paragraph', 'reference', 'blockquote', 'list'],
  })
  md.renderer.rules.math_inline = (tokens, idx) => renderInline(tokens[idx].content)
  md.renderer.rules.math_block = (tokens, idx) => `<p>${renderBlock(tokens[idx].content)}</p>\n`
}