import { parseMdcValue } from '../src/pld/pld-mdc-parse.ts'
import katex from 'katex'

const q = 'Für $G=\\operatorname{ld}(V)$: Welche Einheit?'
console.log('question chars around op:', JSON.stringify(q.slice(6, 30)))
const html = parseMdcValue(q)[0].html
const ann = html.match(/application\/x-tex">([^<]+)/)?.[1]
console.log('annotation tex:', ann)
console.log('katex direct:', katex.renderToString('G=\\operatorname{ld}(V)', { throwOnError: false }).slice(0, 120))
console.log('has katex-html:', html.includes('katex-html'))
console.log('has error color:', html.includes('#cc0000'))