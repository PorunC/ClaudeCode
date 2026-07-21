import { createLoadModelDisplayUseCase } from '../application/status/loadModelDisplay.js'
import { modelDisplayReaders } from '../infrastructure/status/modelDisplayReaders.js'

/** Bind Settings model display loading to production readers. */
export const loadSettingsModelDisplay = createLoadModelDisplayUseCase(
  modelDisplayReaders,
)
