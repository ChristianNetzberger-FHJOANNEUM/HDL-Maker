/**
 * Strips markdown formatting from text for use in analytics event properties.
 * Produces clean, readable text truncated to maxLength characters.
 */
export function stripMarkdownForTracking(text: string, maxLength = 150): string {
  return text
    // LaTeX blocks: $$...$$ and $...$
    .replace(/\$\$[\s\S]*?\$\$/g, '[formula]')
    .replace(/\$[^$]+\$/g, '[formula]')
    // Inline code: `...`
    .replace(/`[^`]+`/g, (match) => match.slice(1, -1))
    // Bold: **...**
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    // Italic: *...*
    .replace(/\*([^*]+)\*/g, '$1')
    // Blanks: ++...++
    .replace(/\+\+[^+]*\+\+/g, '___')
    // Links: [text](url)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Images: ![alt](url)
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim()
    // Truncate
    .slice(0, maxLength)
}
