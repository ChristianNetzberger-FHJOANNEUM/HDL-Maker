/**
 * Minimal static server for export-artifacts (SVG MIME for HTML <img> tests).
 */
const http = require('node:http')
const { readFileSync, existsSync } = require('node:fs')
const { join, normalize } = require('node:path')

/**
 * @param {string} artifactsDir absolute path
 * @param {number} port
 */
function startArtifactsServer(artifactsDir, port) {
  const root = normalize(artifactsDir)
  const server = http.createServer((req, res) => {
    const raw = (req.url || '/').split('?')[0]
    const name = decodeURIComponent(raw.replace(/^\//, ''))
    if (!name || name.includes('..')) {
      res.writeHead(400)
      res.end()
      return
    }
    const file = join(root, name)
    if (!file.startsWith(root) || !existsSync(file)) {
      res.writeHead(404)
      res.end()
      return
    }
    const body = readFileSync(file)
    const ct = name.endsWith('.svg') ? 'image/svg+xml; charset=utf-8' : 'application/octet-stream'
    res.writeHead(200, { 'Content-Type': ct, 'Content-Length': body.length })
    res.end(body)
  })
  server.listen(port, '127.0.0.1')
  return server
}

module.exports = { startArtifactsServer }