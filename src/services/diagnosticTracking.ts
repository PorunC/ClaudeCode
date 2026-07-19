import type {
  Diagnostic,
  DiagnosticFile,
} from '../domain/diagnostics/model.js'
export type {
  Diagnostic,
  DiagnosticFile,
} from '../domain/diagnostics/model.js'
import {
  diagnosticTracker,
  DiagnosticTrackingService as DiagnosticTrackingServiceCore,
} from '../infrastructure/diagnostics/ideDiagnosticTracker.js'
import {
  formatDiagnosticsSummary,
  getDiagnosticSeveritySymbol,
} from '../presentation/diagnostics/formatDiagnostics.js'

type DiagnosticTrackingServiceConstructor =
  typeof DiagnosticTrackingServiceCore & {
    formatDiagnosticsSummary(files: DiagnosticFile[]): string
    getSeveritySymbol(severity: Diagnostic['severity']): string
  }

const DiagnosticTrackingService =
  DiagnosticTrackingServiceCore as DiagnosticTrackingServiceConstructor

function getSeveritySymbol(severity: Diagnostic['severity']): string {
  return getDiagnosticSeveritySymbol(severity)
}

Object.defineProperties(DiagnosticTrackingService, {
  formatDiagnosticsSummary: {
    value: formatDiagnosticsSummary,
    writable: true,
    configurable: true,
  },
  getSeveritySymbol: {
    value: getSeveritySymbol,
    writable: true,
    configurable: true,
  },
})

export {
  diagnosticTracker,
  DiagnosticTrackingService,
}
export type DiagnosticTrackingService = InstanceType<
  typeof DiagnosticTrackingServiceCore
>
