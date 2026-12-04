/**
 * Plain JS snippets for Playwright page.evaluate (avoid tsx __name injection).
 */
function oversizedPathsExpr(threshold) {
  return `(() => {
    const limit = ${threshold};
    const rootSvg = document.querySelector('svg');
    if (!rootSvg) return { count: 0, maxWidth: 0, maxHeight: 0, samples: [] };
    const renderedPathSize = (path) => {
      const nested = path.closest('svg');
      const b = path.getBBox();
      if (!nested || nested === rootSvg) return { w: b.width, h: b.height };
      const nw = parseFloat(nested.getAttribute('width') || '0');
      const nh = parseFloat(nested.getAttribute('height') || '0');
      const vb = nested.viewBox.baseVal;
      const sw = vb.width > 0 && nw > 0 ? nw / vb.width : 1;
      const sh = vb.height > 0 && nh > 0 ? nh / vb.height : 1;
      return { w: b.width * sw, h: b.height * sh };
    };
    const paths = rootSvg.querySelectorAll('path[data-c]');
    let count = 0, maxWidth = 0, maxHeight = 0;
    const samples = [];
    paths.forEach((p) => {
      const { w, h } = renderedPathSize(p);
      if (w > limit || h > limit) {
        count += 1;
        maxWidth = Math.max(maxWidth, w);
        maxHeight = Math.max(maxHeight, h);
        if (samples.length < 5) samples.push(w.toFixed(1) + 'x' + h.toFixed(1));
      }
    });
    return { count, maxWidth, maxHeight, samples };
  })()`
}

function displayTextsExpr(itemsJson) {
  return `(() => {
    const items = ${itemsJson};
    return items.map((item) => {
      const g = document.querySelector('[data-block-id="' + item.id + '"]');
      if (!g) return { id: item.id, ok: false, reason: 'missing block group' };
      const face = g.querySelector('.symbol-face');
      const hosts = Array.from(g.querySelectorAll(':scope > g svg, :scope svg')).filter((s) => !s.closest('.symbol-face'));
      if (item.format === 'plain') {
        const text = g.textContent || '';
        if (!text.includes(item.text)) return { id: item.id, ok: false, reason: 'plain text not in DOM' };
      } else if (hosts.length < 1) {
        return { id: item.id, ok: false, reason: 'no host svg for math/markdown display' };
      }
      if (face && hosts.length > 0) {
        const children = Array.from(g.children);
        const faceIdx = children.indexOf(face);
        const hostEl = hosts[0].parentElement || hosts[0];
        const hostIdx = hostEl ? children.indexOf(hostEl) : -1;
        if (hostIdx >= 0 && faceIdx >= 0 && hostIdx < faceIdx) {
          return { id: item.id, ok: false, reason: 'display under symbol-face' };
        }
      }
      return { id: item.id, ok: true };
    });
  })()`
}

function pngDiffExpr(ra, rb) {
  return `(async () => {
    const load = (src) => new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = src; });
    const ia = await load('data:image/png;base64,${ra}');
    const ib = await load('data:image/png;base64,${rb}');
    const w = Math.min(ia.naturalWidth, ib.naturalWidth);
    const h = Math.min(ia.naturalHeight, ib.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(ia, 0, 0);
    const da = ctx.getImageData(0, 0, w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(ib, 0, 0);
    const db = ctx.getImageData(0, 0, w, h);
    let diff = 0;
    const total = w * h;
    const tol = 18;
    for (let i = 0; i < da.data.length; i += 4) {
      if (Math.abs(da.data[i] - db.data[i]) > tol || Math.abs(da.data[i+1] - db.data[i+1]) > tol || Math.abs(da.data[i+2] - db.data[i+2]) > tol) diff++;
    }
    return { differingPixels: diff, totalPixels: total, ratio: total > 0 ? diff / total : 1 };
  })()`
}

function validateImgExpr(selector, minW, minH) {
  return `(async () => {
    const img = document.querySelector(${JSON.stringify(selector)});
    if (!img) return { ok: false, reason: 'missing img element' };
    try {
      if (typeof img.decode === 'function') await img.decode();
    } catch (e) {
      return { ok: false, reason: 'decode failed: ' + String(e) };
    }
    if (!img.complete) return { ok: false, reason: 'img not complete' };
  const nw = img.naturalWidth || 0;
  const nh = img.naturalHeight || 0;
    if (nw < ${minW} || nh < ${minH}) return { ok: false, reason: 'natural ' + nw + 'x' + nh + ' below minimum' };
    return { ok: true, naturalWidth: nw, naturalHeight: nh };
  })()`
}

module.exports = { oversizedPathsExpr, displayTextsExpr, pngDiffExpr, validateImgExpr }