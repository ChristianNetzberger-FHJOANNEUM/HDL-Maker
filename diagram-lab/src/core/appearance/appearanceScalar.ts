/** Scalar aggregated across a selection (D9 — display only until user commits). */
export type AppearanceScalar<T> = { kind: 'uniform'; value: T } | { kind: 'mixed' }

export function uniformScalar<T>(values: T[], equals: (a: T, b: T) => boolean): AppearanceScalar<T> {
  if (values.length === 0) return { kind: 'uniform', value: values[0] as T }
  const first = values[0]!
  for (let i = 1; i < values.length; i += 1) {
    if (!equals(first, values[i]!)) return { kind: 'mixed' }
  }
  return { kind: 'uniform', value: first }
}

export function scalarUniformValue<T>(field: AppearanceScalar<T>, fallback: T): T {
  return field.kind === 'uniform' ? field.value : fallback
}