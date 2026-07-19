import {
  buildPlanResponseToolInput,
  isKeepContextPlanResponse,
  normalizePlanAcceptanceFeedback,
  type PlanResponseToolInput,
} from '../../domain/plans/planResponseRouting.js'
import type { PlanAllowedPrompt } from './types.js'

export type PlanResponseImage = {
  content: string
  mediaType?: string
}

export type RoutePlanResponseInput = {
  outcome: string
  plan: string
  feedback: string
  planStructureVariant: unknown
  fileBacked: boolean
  planEditedLocally: boolean
  allowedPrompts?: PlanAllowedPrompt[]
  bypassPermissionsAvailable: boolean
  images: readonly PlanResponseImage[]
}

export type RoutedPlanAcceptance = {
  outcome: string
  plan: string
  feedback: string | undefined
  planStructureVariant: unknown
  allowedPrompts?: PlanAllowedPrompt[]
  bypassPermissionsAvailable: boolean
  toolInput: PlanResponseToolInput
}

export type RoutedPlanRejection = {
  plan: string
  feedback: string
  planStructureVariant: unknown
  images: PlanResponseImage[]
}

export type RoutePlanResponseDependencies = {
  isClassifierFeatureEnabled(): boolean
  refineWithUltraplan(input: {
    plan: string
    planStructureVariant: unknown
  }): void
  exitAutoMode(outcome: string): void
  autoNameSession(plan: string, isClearContext: boolean): void
  acceptWithClearContext(input: RoutedPlanAcceptance): void
  acceptWithCurrentContext(input: RoutedPlanAcceptance): boolean
  acceptStandard(input: RoutedPlanAcceptance): boolean
  rejectPlan(input: RoutedPlanRejection): Promise<boolean>
}

/** Route one ExitPlan response through the composed plan use cases. */
export async function routePlanResponse(
  dependencies: RoutePlanResponseDependencies,
  input: RoutePlanResponseInput,
): Promise<void> {
  const acceptFeedback = normalizePlanAcceptanceFeedback(input.feedback)

  if (input.outcome === 'ultraplan') {
    dependencies.refineWithUltraplan({
      plan: input.plan,
      planStructureVariant: input.planStructureVariant,
    })
    return
  }

  const toolInput = buildPlanResponseToolInput(
    input.fileBacked,
    input.planEditedLocally,
    input.plan,
  )
  dependencies.exitAutoMode(input.outcome)

  const classifierFeatureEnabled =
    dependencies.isClassifierFeatureEnabled()
  const keepContext = isKeepContextPlanResponse(
    input.outcome,
    classifierFeatureEnabled,
  )
  if (input.outcome !== 'no') {
    dependencies.autoNameSession(input.plan, !keepContext)
  }

  const acceptance: RoutedPlanAcceptance = {
    outcome: input.outcome,
    plan: input.plan,
    feedback: acceptFeedback,
    planStructureVariant: input.planStructureVariant,
    allowedPrompts: input.allowedPrompts,
    bypassPermissionsAvailable: input.bypassPermissionsAvailable,
    toolInput,
  }
  if (input.outcome !== 'no' && !keepContext) {
    dependencies.acceptWithClearContext(acceptance)
    return
  }
  if (dependencies.acceptWithCurrentContext(acceptance)) return
  if (dependencies.acceptStandard(acceptance)) return

  if (input.outcome === 'no') {
    await dependencies.rejectPlan({
      plan: input.plan,
      feedback: input.feedback,
      planStructureVariant: input.planStructureVariant,
      images: input.images.map(image => ({
        content: image.content,
        mediaType: image.mediaType,
      })),
    })
  }
}
