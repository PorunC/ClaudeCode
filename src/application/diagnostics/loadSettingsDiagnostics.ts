export type SettingsDiagnosticsLoaderDependencies<Diagnostic> = Readonly<{
  loadInstallationDiagnostics(): Promise<readonly Diagnostic[]>
  loadInstallationHealthDiagnostics(): Promise<readonly Diagnostic[]>
  loadMemoryDiagnostics(): Promise<readonly Diagnostic[]>
}>

export type LoadSettingsDiagnostics<Diagnostic> = () => Promise<Diagnostic[]>

/** Aggregate Settings diagnostics in the established sequential order. */
export function createLoadSettingsDiagnosticsUseCase<Diagnostic>(
  dependencies: SettingsDiagnosticsLoaderDependencies<Diagnostic>,
): LoadSettingsDiagnostics<Diagnostic> {
  return async () => [
    ...(await dependencies.loadInstallationDiagnostics()),
    ...(await dependencies.loadInstallationHealthDiagnostics()),
    ...(await dependencies.loadMemoryDiagnostics()),
  ]
}
