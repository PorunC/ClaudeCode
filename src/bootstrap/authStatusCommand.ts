import { createQueryAuthStatusUseCase } from '../application/auth/queryAuthStatus.js'
import { authStatusSourceReaders } from '../infrastructure/auth/statusReaders.js'
import { createAuthStatusCommand } from '../presentation/auth/status.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { loadSettingsAuthStatus } from './settingsAuthStatus.js'

const queryAuthStatus = createQueryAuthStatusUseCase({
  ...authStatusSourceReaders,
  loadDetailedAuthStatus: loadSettingsAuthStatus,
})

/** Production auth status command with process effects bound at Bootstrap. */
export const authStatus = createAuthStatusCommand({
  queryAuthStatus,
  stringify: jsonStringify,
  writeOutput: output => {
    process.stdout.write(output)
  },
  exit: code => {
    process.exit(code)
  },
})
