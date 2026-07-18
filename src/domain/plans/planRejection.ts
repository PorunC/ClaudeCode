export type PlanRejectionDecision =
  | { kind: 'wait-for-feedback' }
  | { kind: 'reject'; feedback: string | undefined }

/** Normalize rejection feedback and preserve the image-only placeholder. */
export function getPlanRejectionDecision(
  feedback: string,
  imageCount: number,
): PlanRejectionDecision {
  const trimmedFeedback = feedback.trim()
  if (trimmedFeedback) return { kind: 'reject', feedback: trimmedFeedback }
  if (imageCount > 0) {
    return { kind: 'reject', feedback: '(See attached image)' }
  }
  return { kind: 'wait-for-feedback' }
}
