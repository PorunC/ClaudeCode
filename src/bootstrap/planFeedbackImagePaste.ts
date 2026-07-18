import {
  addPlanFeedbackImage as runAddPlanFeedbackImage,
  type AddPlanFeedbackImageDependencies,
  type AddPlanFeedbackImageInput,
} from '../application/plans/addPlanFeedbackImage.js'
import {
  cachePlanFeedbackImagePath,
  storePlanFeedbackImage,
} from '../infrastructure/plans/planFeedbackImageStorage.js'

const dependencies: AddPlanFeedbackImageDependencies = {
  cacheImagePath: cachePlanFeedbackImagePath,
  storeImage: storePlanFeedbackImage,
}

export function createPlanFeedbackImagePaste(
  adapters: AddPlanFeedbackImageDependencies,
): (input: AddPlanFeedbackImageInput) => void {
  return input => {
    runAddPlanFeedbackImage(adapters, input)
  }
}

/** Runtime-composed pasted-image flow for the ExitPlan presentation. */
export const addPlanFeedbackImage = createPlanFeedbackImagePaste(dependencies)
