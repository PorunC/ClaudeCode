import { feature } from 'bun:bundle'
import { createInitCommandUseCase } from '../application/commands/initCommand.js'
import {
  selectInitVariant,
  type InitVariant,
} from '../domain/commands/initVariant.js'
import { createInitCommand } from '../presentation/commands/init.js'
import { maybeMarkProjectOnboardingComplete } from '../projectOnboardingState.js'
import { isEnvTruthy } from '../utils/envUtils.js'

export type InitVariantResolverDependencies = Readonly<{
  isNewInitEnabled(): boolean
  getUserType(): string | undefined
  getNewInitEnvironmentValue(): string | undefined
  isEnvironmentTruthy(value: string | undefined): boolean
}>

/** Preserve the gate's live reads and historical short-circuit order. */
export function createInitVariantResolver(
  dependencies: InitVariantResolverDependencies,
): () => InitVariant {
  return () => {
    if (!dependencies.isNewInitEnabled()) {
      return selectInitVariant({
        newInitEnabled: false,
        internalUser: false,
        environmentEnabled: false,
      })
    }

    const internalUser = dependencies.getUserType() === 'ant'
    if (internalUser) {
      return selectInitVariant({
        newInitEnabled: true,
        internalUser: true,
        environmentEnabled: false,
      })
    }

    return selectInitVariant({
      newInitEnabled: true,
      internalUser: false,
      environmentEnabled: dependencies.isEnvironmentTruthy(
        dependencies.getNewInitEnvironmentValue(),
      ),
    })
  }
}

const resolveInitVariant = createInitVariantResolver({
  isNewInitEnabled: () => {
    if (feature('NEW_INIT')) return true
    return false
  },
  getUserType: () => process.env.USER_TYPE,
  getNewInitEnvironmentValue: () => process.env.CLAUDE_CODE_NEW_INIT,
  isEnvironmentTruthy: isEnvTruthy,
})

const initCommandUseCase = createInitCommandUseCase({
  resolveVariant: resolveInitVariant,
  markProjectOnboardingComplete: maybeMarkProjectOnboardingComplete,
})

/** Production `/init` command with runtime gates and persistence composed. */
export const initCommand = createInitCommand(initCommandUseCase)
