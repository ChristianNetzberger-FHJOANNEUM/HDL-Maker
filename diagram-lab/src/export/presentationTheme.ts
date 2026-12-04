/**
 * D5e — authoritative static presentation colours (mirrors diagram-lab/src/style.css).
 * Editor CSS may still apply for interactive chrome; export inlines these values.
 */
export const PRESENTATION_THEME = {
  wireStroke: '#243140',
  wireStrokeWidth: 1.4,
  wireSelectedStroke: '#1d6fd6',
  junctionFill: '#243140',
  junctionStroke: '#ffffff',
  junctionStrokeWidth: 1,
  junctionRadius: 5,
  arrowFill: '#243140',
  freeEndTipRadius: 1.45,
  plainBlockFill: '#ffffff',
  plainBlockStroke: '#243140',
  plainBlockStrokeWidth: 1.5,
  plainBlockRadius: 4,
  textPrimary: '#243140',
  textSecondary: '#1c2430',
  instanceNameFontSize: 12,
  portNameFontSize: 11,
  symLabelFontSize: 13,
  portMarkRadius: 3.5,
  mathFallback: '#a33',
  defaultBackground: '#ffffff',
  fontFamily: '"Segoe UI", sans-serif',
} as const

export type ExportBackground = 'transparent' | 'white' | string