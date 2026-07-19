export type FirstTokenDateAuthHeaders = {
  headers: Record<string, string>
  error?: string
}

export type FetchFirstTokenDateDependencies = {
  getCachedFirstTokenDate(): unknown
  getAuthHeaders(): FirstTokenDateAuthHeaders
  requestFirstTokenDate(headers: Record<string, string>): Promise<unknown>
  isFirstTokenDateValid(value: unknown): boolean
  persistFirstTokenDate(value: unknown): void
  reportError(error: unknown): void
}

/** Fetch and persist first-token metadata while keeping I/O behind ports. */
export async function fetchAndStoreFirstTokenDate(
  dependencies: FetchFirstTokenDateDependencies,
): Promise<void> {
  try {
    if (dependencies.getCachedFirstTokenDate() !== undefined) return

    const authHeaders = dependencies.getAuthHeaders()
    if (authHeaders.error) {
      dependencies.reportError(
        new Error(`Failed to get auth headers: ${authHeaders.error}`),
      )
      return
    }

    const firstTokenDate = await dependencies.requestFirstTokenDate(
      authHeaders.headers,
    )
    if (
      firstTokenDate !== null &&
      !dependencies.isFirstTokenDateValid(firstTokenDate)
    ) {
      dependencies.reportError(
        new Error(
          `Received invalid first_token_date from API: ${firstTokenDate}`,
        ),
      )
      return
    }

    dependencies.persistFirstTokenDate(firstTokenDate)
  } catch (error) {
    dependencies.reportError(error)
  }
}
