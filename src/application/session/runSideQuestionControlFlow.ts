export type SideQuestionControlResponder<Result> = Readonly<{
  sendSuccess(result: Result): void
  sendError(error: unknown): void
}>

export type SideQuestionControlDependencies<CacheSafeParams, Result> =
  Readonly<{
    getSavedCacheSafeParams(): CacheSafeParams | null
    refreshSavedCacheSafeParams(saved: CacheSafeParams): CacheSafeParams
    buildFallbackCacheSafeParams(): Promise<CacheSafeParams>
    runSideQuestion(input: {
      question: string
      cacheSafeParams: CacheSafeParams
    }): Promise<Result>
  }>

export type SideQuestionControlFlow<Result> = (
  question: string,
  responder: SideQuestionControlResponder<Result>,
) => Promise<void>

/** Coordinate a non-blocking side question over cache and response ports. */
export function createSideQuestionControlFlow<CacheSafeParams, Result>(
  dependencies: SideQuestionControlDependencies<CacheSafeParams, Result>,
): SideQuestionControlFlow<Result> {
  return async (question, responder) => {
    try {
      const saved = dependencies.getSavedCacheSafeParams()
      const cacheSafeParams = saved
        ? dependencies.refreshSavedCacheSafeParams(saved)
        : await dependencies.buildFallbackCacheSafeParams()
      const result = await dependencies.runSideQuestion({
        question,
        cacheSafeParams,
      })
      responder.sendSuccess(result)
    } catch (error) {
      responder.sendError(error)
    }
  }
}
