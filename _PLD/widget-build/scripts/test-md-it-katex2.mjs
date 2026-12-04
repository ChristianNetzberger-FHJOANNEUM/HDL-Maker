import MarkdownIt from 'markdown-it'
import markdownItKatex from 'markdown-it-katex'

const md = new MarkdownIt({ html: false, breaks: true })
md.use(markdownItKatex, { throwOnError: false })

const src = 'Für $G=\\operatorname{ld}(V)$: test'
const out = md.renderInline(src)
console.log('error color:', out.includes('#cc0000'))
console.log('operatorname mop:', out.includes('mop'))