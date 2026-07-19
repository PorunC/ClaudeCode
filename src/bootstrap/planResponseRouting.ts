import { feature } from 'bun:bundle'
import type { ImageBlockParam } from '@anthropic-ai/sdk/resources/messages.mjs'
import {
  routePlanResponse as runRoutePlanResponse,
  type RoutePlanResponseDependencies,
  type RoutePlanResponseInput,
} from '../application/plans/routePlanResponse.js'
import type { AutoNameSessionFromPlanUseCase } from '../application/session/autoNameSessionFromPlan.js'
import type { ToolPermissionContext } from '../Tool.js'
import type { PermissionUpdate } from '../utils/permissions/PermissionUpdateSchema.js'
import {
  acceptPlanWithClearContext as runClearContextAcceptance,
  type ClearContextInitialMessage,
  type ClearContextPlanAcceptanceInput,
} from './clearContextPlanAcceptance.js'
import {
  acceptPlanWithCurrentContext as runCurrentContextAcceptance,
  type CurrentContextPlanAcceptanceInput,
} from './currentContextPlanAcceptance.js'
import {
  exitPlanAutoMode as runPlanAutoModeExit,
  type PlanAutoModeExitHandler,
} from './planAutoModeExit.js'
import { rejectPlan as runPlanRejection } from './planRejection.js'
import { autoNameSessionFromPlan as runPlanSessionNaming } from './planSessionNaming.js'
import { acceptStandardPlan as runStandardPlanAcceptance } from './standardPlanAcceptance.js'
import {
  refinePlanWithUltraplan as runUltraplanRefinement,
  type UltraplanRefinementInput,
} from './ultraplanRefinement.js'

export type PlanResponseRoutingInput = RoutePlanResponseInput &
  Pick<UltraplanRefinementInput, 'getAppState' | 'setAppState'> & {
    updateToolPermissionContext(
      update: (context: ToolPermissionContext) => ToolPermissionContext,
    ): void
    setPendingInitialMessage(message: ClearContextInitialMessage): void
    setDisplayedSessionName(name: string): void
    onDone(): void
    onReject(): void
    allowToolUse(
      input: { plan?: string },
      permissionUpdates: PermissionUpdate[],
      feedback?: string,
    ): void
    rejectToolUse(
      feedback?: string,
      imageBlocks?: ImageBlockParam[],
    ): void
  }

export type PlanResponseRoutingComposition = {
  isClassifierFeatureEnabled(): boolean
  refineWithUltraplan(input: UltraplanRefinementInput): void
  exitAutoMode: PlanAutoModeExitHandler
  autoNameSession: AutoNameSessionFromPlanUseCase
  acceptWithClearContext(input: ClearContextPlanAcceptanceInput): void
  acceptWithCurrentContext<ToolInput>(
    input: CurrentContextPlanAcceptanceInput<ToolInput>,
  ): boolean
  acceptStandard: typeof acceptStandardPlan
  rejectPlan: typeof rejectPlan
}

export function createPlanResponseRouter(
  composition: PlanResponseRoutingComposition,
): (input: PlanResponseRoutingInput) => Promise<void> {
  return input => {
    const dependencies: RoutePlanResponseDependencies = {
      isClassifierFeatureEnabled: () =>
        composition.isClassifierFeatureEnabled(),
      refineWithUltraplan: routed =>
        composition.refineWithUltraplan({
          ...routed,
          getAppState: input.getAppState,
          setAppState: input.setAppState,
          onDone: () => input.onDone(),
          onReject: () => input.onReject(),
          rejectToolUse: message => input.rejectToolUse(message),
        }),
      exitAutoMode: outcome => {
        composition.exitAutoMode({
          outcome,
          updateToolPermissionContext: update =>
            input.updateToolPermissionContext(update),
        })
      },
      autoNameSession: (plan, isClearContext) =>
        composition.autoNameSession({
          plan,
          isClearContext,
          setDisplayedName: name => input.setDisplayedSessionName(name),
        }),
      acceptWithClearContext: routed =>
        composition.acceptWithClearContext({
          outcome: routed.outcome,
          plan: routed.plan,
          feedback: routed.feedback,
          planStructureVariant: routed.planStructureVariant,
          allowedPrompts: routed.allowedPrompts,
          setPendingInitialMessage: message =>
            input.setPendingInitialMessage(message),
          onDone: () => input.onDone(),
          onReject: () => input.onReject(),
          rejectToolUse: () => input.rejectToolUse(),
        }),
      acceptWithCurrentContext: routed =>
        composition.acceptWithCurrentContext({
          outcome: routed.outcome,
          plan: routed.plan,
          feedback: routed.feedback,
          planStructureVariant: routed.planStructureVariant,
          allowedPrompts: routed.allowedPrompts,
          bypassPermissionsAvailable: routed.bypassPermissionsAvailable,
          toolInput: routed.toolInput,
          updateToolPermissionContext: update =>
            input.updateToolPermissionContext(update),
          onDone: () => input.onDone(),
          allowToolUse: (toolInput, updates, feedback) =>
            input.allowToolUse(toolInput, updates, feedback),
        }),
      acceptStandard: routed =>
        composition.acceptStandard({
          outcome: routed.outcome,
          plan: routed.plan,
          feedback: routed.feedback,
          planStructureVariant: routed.planStructureVariant,
          allowedPrompts: routed.allowedPrompts,
          toolInput: routed.toolInput,
          onDone: () => input.onDone(),
          allowToolUse: (toolInput, updates, feedback) =>
            input.allowToolUse(toolInput, updates, feedback),
        }),
      rejectPlan: routed =>
        composition.rejectPlan({
          ...routed,
          onDone: () => input.onDone(),
          onReject: () => input.onReject(),
          rejectToolUse: (feedback, blocks) =>
            input.rejectToolUse(feedback, blocks),
        }),
    }
    return runRoutePlanResponse(dependencies, input)
  }
}

/** Runtime-composed response router for the ExitPlan presentation. */
export const routePlanResponse = createPlanResponseRouter({
  isClassifierFeatureEnabled: () =>
    feature('TRANSCRIPT_CLASSIFIER') ? true : false,
  refineWithUltraplan: runUltraplanRefinement,
  exitAutoMode: runPlanAutoModeExit,
  autoNameSession: runPlanSessionNaming,
  acceptWithClearContext: runClearContextAcceptance,
  acceptWithCurrentContext: runCurrentContextAcceptance,
  acceptStandard: runStandardPlanAcceptance,
  rejectPlan: runPlanRejection,
})
