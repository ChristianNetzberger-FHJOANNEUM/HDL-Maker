import MarkdownIt from 'markdown-it'
import markdownItKatex from 'markdown-it-katex'

const md = new MarkdownIt({ html: false, breaks: true })
md.use(markdownItKatex, { throwOnError: false, output: 'html', delimiters: 'dollars' })

const src = 'Für $G=\\operatorname{ld}(V)$: test'
console.log('src:', JSON.stringify(src))
const out = md.renderInline(src)
console.log(out)
console.log('error color:', out.includes('#cc0000'))