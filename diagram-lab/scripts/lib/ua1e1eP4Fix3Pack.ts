/**
 * UA1e.1e P4 Fix-3 — regression bundle (Fix-1 + Fix-2 packs).
 */

import { runUa1e1eP4Fix2Pack } from './ua1e1eP4Fix2Pack'

export function runUa1e1eP4Fix3Pack(issues: string[]): void {
  runUa1e1eP4Fix2Pack(issues)
}