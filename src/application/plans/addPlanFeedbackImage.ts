import {
  createPastedPlanFeedbackImage,
  type CreatePastedPlanFeedbackImageInput,
  type PastedPlanFeedbackImage,
} from '../../domain/plans/pastedPlanFeedbackImage.js'

export type AddPlanFeedbackImageInput = CreatePastedPlanFeedbackImageInput & {
  publishImage(image: PastedPlanFeedbackImage): void
}

export type AddPlanFeedbackImageDependencies = {
  cacheImagePath(image: PastedPlanFeedbackImage): string | null
  storeImage(image: PastedPlanFeedbackImage): Promise<string | null>
}

/** Cache, persist, then publish a newly pasted plan-feedback image. */
export function addPlanFeedbackImage(
  dependencies: AddPlanFeedbackImageDependencies,
  input: AddPlanFeedbackImageInput,
): PastedPlanFeedbackImage {
  const image = createPastedPlanFeedbackImage({
    id: input.id,
    content: input.content,
    mediaType: input.mediaType,
    filename: input.filename,
    dimensions: input.dimensions,
  })
  dependencies.cacheImagePath(image)
  void dependencies.storeImage(image)
  input.publishImage(image)
  return image
}
