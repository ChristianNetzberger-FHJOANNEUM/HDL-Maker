/** No-op analytics for offline PLD — satisfies Quiz.vue without contacting Plausible. */
export function useTracking() {
  const plausibleTrack = (_event: string, _props?: Record<string, unknown>) => {}
  return { plausibleTrack }
}