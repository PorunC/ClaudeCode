import type { PastedPlanFeedbackImage } from '../../domain/plans/pastedPlanFeedbackImage.js'
import {
  cacheImagePath,
  storeImage,
} from '../../utils/imageStore.js'

export type PlanFeedbackImageStorageDependencies = {
  cachePath: typeof cacheImagePath
  store: typeof storeImage
}

const defaultDependencies: PlanFeedbackImageStorageDependencies = {
  cachePath: cacheImagePath,
  store: storeImage,
}

export function cachePlanFeedbackImagePath(
  image: PastedPlanFeedbackImage,
  dependencies: PlanFeedbackImageStorageDependencies = defaultDependencies,
): string | null {
  return dependencies.cachePath(image)
}

export function storePlanFeedbackImage(
  image: PastedPlanFeedbackImage,
  dependencies: PlanFeedbackImageStorageDependencies = defaultDependencies,
): Promise<string | null> {
  return dependencies.store(image)
}
