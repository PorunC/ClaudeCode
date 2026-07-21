import { createLoadSettingsDiagnosticsUseCase } from '../application/diagnostics/loadSettingsDiagnostics.js'
import {
  buildInstallationDiagnostics,
  buildInstallationHealthDiagnostics,
  buildMemoryDiagnostics,
} from '../utils/status.js'

/** Bind Settings diagnostics aggregation to the production readers. */
export const loadSettingsDiagnostics =
  createLoadSettingsDiagnosticsUseCase({
    loadInstallationDiagnostics: buildInstallationDiagnostics,
    loadInstallationHealthDiagnostics:
      buildInstallationHealthDiagnostics,
    loadMemoryDiagnostics: buildMemoryDiagnostics,
  })
