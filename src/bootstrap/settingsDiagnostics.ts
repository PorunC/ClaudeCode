import { createLoadSettingsDiagnosticsUseCase } from '../application/diagnostics/loadSettingsDiagnostics.js'
import {
  loadInstallationDiagnostics,
  loadInstallationHealthDiagnostics,
  loadMemoryDiagnostics,
} from '../infrastructure/diagnostics/settingsDiagnostics.js'

/** Bind Settings diagnostics aggregation to the production readers. */
export const loadSettingsDiagnostics =
  createLoadSettingsDiagnosticsUseCase({
    loadInstallationDiagnostics,
    loadInstallationHealthDiagnostics:
      loadInstallationHealthDiagnostics,
    loadMemoryDiagnostics,
  })
