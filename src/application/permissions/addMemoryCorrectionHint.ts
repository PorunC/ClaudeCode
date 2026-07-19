import { appendMemoryCorrectionHint } from '../../domain/permissions/memoryCorrectionHint.js'

export type MemoryCorrectionHintDependencies = {
  isAutoMemoryEnabled(): boolean
  isCorrectionHintEnabled(): boolean
}

/** Resolve runtime policy before applying the pure rejection-message rule. */
export function addMemoryCorrectionHint(
  dependencies: MemoryCorrectionHintDependencies,
  message: string,
): string {
  const enabled =
    dependencies.isAutoMemoryEnabled() &&
    dependencies.isCorrectionHintEnabled()
  return appendMemoryCorrectionHint(message, enabled)
}
