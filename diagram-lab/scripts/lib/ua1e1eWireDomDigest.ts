/**
 * DOM wire/junction/label fingerprints for UA1e.1e P3 user-path on `/` (no C2E driver).
 */

export function wireGeometryDomDigestFn(): string {
  const wires = [...document.querySelectorAll('polyline.wire')]
    .map((el) => el.getAttribute('points') ?? '')
    .sort()
  const junctions = [...document.querySelectorAll('circle.junction')]
    .map((el) => `${el.getAttribute('cx')},${el.getAttribute('cy')}`)
    .sort()
  const labels = [...document.querySelectorAll('.label-group')]
    .map((el) => {
      const text = el.querySelector('.label')?.textContent?.trim() ?? ''
      const hit = el.querySelector('.label-hit')
      return `${text}@${hit?.getAttribute('cx')},${hit?.getAttribute('cy')}`
    })
    .sort()
  return JSON.stringify({ wires, junctions, labels })
}

export function wireTopologyDomDigestFn(): string {
  const wirePointCounts = [...document.querySelectorAll('polyline.wire')]
    .map((el) => (el.getAttribute('points') ?? '').trim().split(/\s+/).filter(Boolean).length)
    .sort((a, b) => a - b)
  const labels = [...document.querySelectorAll('.label-group')]
    .map((el) => el.querySelector('.label')?.textContent?.trim() ?? '')
    .sort()
  return JSON.stringify({
    wires: wirePointCounts.length,
    junctions: document.querySelectorAll('circle.junction').length,
    labels,
  })
}