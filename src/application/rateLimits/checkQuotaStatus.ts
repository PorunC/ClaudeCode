export type QuotaPreflightDependencies<Headers, ApiError> = {
  isEssentialTrafficOnly(): boolean
  shouldProcessRateLimits(): boolean
  isNonInteractiveSession(): boolean
  requestQuotaHeaders(): Promise<Headers>
  applyHeaders(headers: Headers): void
  isApiError(error: unknown): error is ApiError
  applyApiError(error: ApiError): void
}

/** Run the quota preflight while keeping gates and network access behind ports. */
export async function checkQuotaStatus<Headers, ApiError>(
  dependencies: QuotaPreflightDependencies<Headers, ApiError>,
): Promise<void> {
  if (dependencies.isEssentialTrafficOnly()) return
  if (!dependencies.shouldProcessRateLimits()) return
  if (dependencies.isNonInteractiveSession()) return

  try {
    const headers = await dependencies.requestQuotaHeaders()
    dependencies.applyHeaders(headers)
  } catch (error) {
    if (dependencies.isApiError(error)) {
      dependencies.applyApiError(error)
    }
  }
}
