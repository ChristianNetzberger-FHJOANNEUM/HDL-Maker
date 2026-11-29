/** Timing statistics for D5d.0-B Node harness (no Vue). */

/** New runs only — legacy JSON used index-based p95 and odd-only median. */
export const DURATION_STATS_AGGREGATION_ID = 'duration-linear-v2' as const

export type DurationStatsMs = {
  samples: number
  median: number
  p95: number
  max: number
  min: number
}

/** Median: for even n, arithmetic mean of the two central sorted samples. */
function medianSorted(sorted: number[]): number {
  const n = sorted.length
  if (n === 0) return 0
  if (n === 1) return sorted[0]!
  const mid = Math.floor(n / 2)
  if (n % 2 === 1) return sorted[mid]!
  return (sorted[mid - 1]! + sorted[mid]!) / 2
}

/** Linear interpolation percentile on [0,1] over sorted samples (Hyndman type 7 style on ranks). */
export function percentileLinear(sorted: number[], p: number): number {
  const n = sorted.length
  if (n === 0) return 0
  if (n === 1) return sorted[0]!
  const rank = (n - 1) * p
  const lo = Math.floor(rank)
  const hi = Math.ceil(rank)
  if (lo === hi) return sorted[lo]!
  const weight = rank - lo
  return sorted[lo]! * (1 - weight) + sorted[hi]! * weight
}

export function durationStatsMs(samples: number[]): DurationStatsMs {
  const sorted = [...samples].sort((a, b) => a - b)
  const n = sorted.length
  if (n === 0) {
    return { samples: 0, median: 0, p95: 0, max: 0, min: 0 }
  }
  return {
    samples: n,
    median: medianSorted(sorted),
    p95: percentileLinear(sorted, 0.95),
    max: sorted[n - 1]!,
    min: sorted[0]!,
  }
}

export function sumWaypointCount(segments: { points: unknown[] }[]): number {
  return segments.reduce((total, segment) => total + segment.points.length, 0)
}