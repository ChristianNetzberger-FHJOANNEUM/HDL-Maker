/**
 * UA1e.1e P4 Fix-2 — regression bundle (selection double-toggle is UI-only; F2-a11 via packs).
 */

import { runUa1e1eP4Fix1Pack } from './ua1e1eP4Fix1Pack'
import { runUa1e1eP4MixedDuplicatePack } from './ua1e1eP4MixedDuplicatePack'

export function runUa1e1eP4Fix2Pack(issues: string[]): void {
  runUa1e1eP4Fix1Pack(issues)
  runUa1e1eP4MixedDuplicatePack(issues)
}