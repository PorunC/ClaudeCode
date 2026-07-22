export type FeedbackSubmissionResult = Readonly<{
  success: boolean
  feedbackId?: string
  isZdrOrg?: boolean
}>

export type SubmitFeedbackDependencies = Readonly<{
  isEssentialTrafficOnly(): boolean
  send(data: unknown, signal?: AbortSignal): Promise<FeedbackSubmissionResult>
}>

/** Apply the traffic policy before delegating a feedback report to transport. */
export function createSubmitFeedback(
  dependencies: SubmitFeedbackDependencies,
): (data: unknown, signal?: AbortSignal) => Promise<FeedbackSubmissionResult> {
  return async function submitFeedback(
    data: unknown,
    signal?: AbortSignal,
  ): Promise<FeedbackSubmissionResult> {
    if (dependencies.isEssentialTrafficOnly()) {
      return { success: false }
    }
    return dependencies.send(data, signal)
  }
}
