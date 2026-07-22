export type ModelValueSelection =
  | { type: 'default' }
  | { type: 'explicit'; model: string }

export type BridgeModelSelection =
  | ModelValueSelection
  | { type: 'clear' }

export type SdkControlModelSelection = Readonly<{
  modelArgument: string
  selection: ModelValueSelection
}>

/** Classify the SDK control value while preserving its missing-value default. */
export function classifySdkControlModelSelection(
  requestedModel: string | undefined,
): SdkControlModelSelection {
  const modelArgument = requestedModel ?? 'default'
  return {
    modelArgument,
    selection:
      modelArgument === 'default'
        ? { type: 'default' }
        : { type: 'explicit', model: modelArgument },
  }
}

/** Classify bridge model updates, where a missing value clears the override. */
export function classifyBridgeModelSelection(
  requestedModel: string | undefined,
): BridgeModelSelection {
  if (requestedModel === undefined) return { type: 'clear' }
  if (requestedModel === 'default') return { type: 'default' }
  return { type: 'explicit', model: requestedModel }
}

/** Resolve the interactive bridge value, where default clears the override. */
export function resolveInteractiveBridgeModelOverride(
  requestedModel: string | undefined,
): string | null {
  return requestedModel === 'default' ? null : requestedModel ?? null
}
