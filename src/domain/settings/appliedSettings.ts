export type ControlAppliedSettings = Readonly<{
  model: string
  effort: string | null
}>

/** Project runtime model and effort values into the SDK settings contract. */
export function projectControlAppliedSettings(
  model: string,
  effort: unknown,
): ControlAppliedSettings {
  return {
    model,
    // Numeric effort is ant-only; the SDK settings schema is string-level only.
    effort: typeof effort === 'string' ? effort : null,
  }
}
