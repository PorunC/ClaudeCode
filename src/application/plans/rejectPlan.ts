import { getPlanRejectionDecision } from '../../domain/plans/planRejection.js'

export type PlanFeedbackImage = {
  content: string
  mediaType?: string
}

export type PlanRejectionExitEvent = {
  planLengthChars: number
  outcome: 'no'
  planStructureVariant: unknown
}

export type RejectPlanInput<ImageBlock> = {
  plan: string
  feedback: string
  planStructureVariant: unknown
  images: readonly PlanFeedbackImage[]
  onDone(): void
  onReject(): void
  rejectToolUse(
    feedback: string | undefined,
    imageBlocks: ImageBlock[] | undefined,
  ): void
}

export type RejectPlanDependencies<ImageBlock> = {
  recordPlanExit(event: PlanRejectionExitEvent): void
  prepareImage(image: PlanFeedbackImage): Promise<ImageBlock>
}

/** Prepare optional image feedback before rejecting an offered plan. */
export async function rejectPlan<ImageBlock>(
  dependencies: RejectPlanDependencies<ImageBlock>,
  input: RejectPlanInput<ImageBlock>,
): Promise<boolean> {
  const decision = getPlanRejectionDecision(input.feedback, input.images.length)
  if (decision.kind === 'wait-for-feedback') return false

  dependencies.recordPlanExit({
    planLengthChars: input.plan.length,
    outcome: 'no',
    planStructureVariant: input.planStructureVariant,
  })

  const imageBlocks =
    input.images.length > 0
      ? await Promise.all(
          input.images.map(image => dependencies.prepareImage(image)),
        )
      : undefined

  input.onDone()
  input.onReject()
  input.rejectToolUse(
    decision.feedback,
    imageBlocks && imageBlocks.length > 0 ? imageBlocks : undefined,
  )
  return true
}
