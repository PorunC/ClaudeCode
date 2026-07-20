import type { UUID } from 'crypto'
import {
  generateAndPersistSessionTitle,
  type GenerateAndPersistSessionTitleDependencies,
  type GenerateAndPersistSessionTitleUseCase,
} from '../application/session/generateAndPersistSessionTitle.js'
import { logError } from '../utils/log.js'
import { saveAiGeneratedTitle } from '../utils/sessionStorage.js'
import { generateSessionTitle } from '../utils/sessionTitle.js'
import { getSessionId } from './state.js'

export function createGenerateSdkSessionTitleUseCase(
  dependencies: GenerateAndPersistSessionTitleDependencies,
): GenerateAndPersistSessionTitleUseCase {
  return input => generateAndPersistSessionTitle(dependencies, input)
}

/** Production binding for SDK title generation and optional transcript persistence. */
export const generateSdkSessionTitle = createGenerateSdkSessionTitleUseCase({
  generateTitle: generateSessionTitle,
  persistTitle: title =>
    saveAiGeneratedTitle(getSessionId() as UUID, title),
  reportPersistenceFailure: logError,
})
