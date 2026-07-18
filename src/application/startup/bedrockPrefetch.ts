export type BedrockPrefetchDependencies = {
  hasAwsAuthRefresh(): boolean
  hasAwsCredentialExport(): boolean
  isAwsAuthRefreshFromProjectSettings(): boolean
  isAwsCredentialExportFromProjectSettings(): boolean
  hasTrust(): boolean
  isNonInteractiveSession(): boolean
  refreshAwsCredentials(): void | Promise<unknown>
  initializeModelStrings(): void
}

/** Start trusted Bedrock credential and model discovery without blocking startup. */
export function prefetchBedrockIfSafe(
  dependencies: BedrockPrefetchDependencies,
): void {
  if (
    !dependencies.hasAwsAuthRefresh() &&
    !dependencies.hasAwsCredentialExport()
  ) {
    return
  }

  const usesProjectCommand =
    dependencies.isAwsAuthRefreshFromProjectSettings() ||
    dependencies.isAwsCredentialExportFromProjectSettings()
  if (
    usesProjectCommand &&
    !dependencies.hasTrust() &&
    !dependencies.isNonInteractiveSession()
  ) {
    return
  }

  void dependencies.refreshAwsCredentials()
  dependencies.initializeModelStrings()
}
