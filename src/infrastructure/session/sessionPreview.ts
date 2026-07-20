import type { LogOption } from '../../types/logs.js'
import { loadFullLog } from '../../utils/sessionStorage.js'

export type SessionPreviewStorageDependencies = {
  loadFullLog(log: LogOption): Promise<LogOption>
}

const defaultDependencies: SessionPreviewStorageDependencies = {
  loadFullLog,
}

/** Load a complete transcript through the restored storage adapter. */
export function loadSessionPreviewLog(
  log: LogOption,
  dependencies: SessionPreviewStorageDependencies = defaultDependencies,
): Promise<LogOption> {
  return dependencies.loadFullLog(log)
}
