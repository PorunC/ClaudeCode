import {
  jsonStringify,
  writeFileSync_DEPRECATED,
} from '../../utils/slowOperations.js'

/** Restore the invalid config file using the established persisted format. */
export function resetInvalidConfigFile(
  filePath: string,
  defaultConfig: unknown,
): void {
  writeFileSync_DEPRECATED(
    filePath,
    jsonStringify(defaultConfig, null, 2),
    {
      flush: false,
      encoding: 'utf8',
    },
  )
}
