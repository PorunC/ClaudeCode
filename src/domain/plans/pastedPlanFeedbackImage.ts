export type PlanFeedbackImageDimensions = {
  originalWidth?: number
  originalHeight?: number
  displayWidth?: number
  displayHeight?: number
}

export type PastedPlanFeedbackImage = {
  id: number
  type: 'image'
  content: string
  mediaType: string
  filename: string
  dimensions?: PlanFeedbackImageDimensions
}

export type CreatePastedPlanFeedbackImageInput = {
  id: number
  content: string
  mediaType?: string
  filename?: string
  dimensions?: PlanFeedbackImageDimensions
}

/** Apply the established defaults to a pasted plan-feedback image. */
export function createPastedPlanFeedbackImage(
  input: CreatePastedPlanFeedbackImageInput,
): PastedPlanFeedbackImage {
  return {
    id: input.id,
    type: 'image',
    content: input.content,
    mediaType: input.mediaType || 'image/png',
    filename: input.filename || 'Pasted image',
    dimensions: input.dimensions,
  }
}
