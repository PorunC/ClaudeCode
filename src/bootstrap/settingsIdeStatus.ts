import { createLoadIDEStatusUseCase } from '../application/status/loadIdeStatus.js'
import { getIdeClientName } from './ideMcpConnection.js'

/** Bind Settings IDE status loading to the composed terminal fallback query. */
export const loadSettingsIDEStatus = createLoadIDEStatusUseCase({
  getIdeClientName,
})
