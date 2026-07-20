import { isLiteLog } from '../../domain/session/sessionLogIdentity.js'
import type { LogOption } from '../../types/logs.js'

export type LoadSessionPreviewDependencies = {
  loadFullLog(log: LogOption): Promise<LogOption>
}

export type LoadSessionPreviewUseCase = (
  log: LogOption,
) => Promise<LogOption> | null

/** Request transcript hydration only for lite session descriptors. */
export function loadSessionPreview(
  dependencies: LoadSessionPreviewDependencies,
  log: LogOption,
): Promise<LogOption> | null {
  return isLiteLog(log) ? dependencies.loadFullLog(log) : null
}
