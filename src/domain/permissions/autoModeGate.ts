import {
  getAutoModeUnavailableReason,
  type AutoModeUnavailableReason,
} from './permissionModeTransitions.js'

export type AutoModeEnabledState = 'enabled' | 'disabled' | 'opt-in'

const AUTO_MODE_ENABLED_DEFAULT: AutoModeEnabledState = 'disabled'

export function parseAutoModeEnabledState(
  value: unknown,
): AutoModeEnabledState {
  if (value === 'enabled' || value === 'disabled' || value === 'opt-in') {
    return value
  }
  return AUTO_MODE_ENABLED_DEFAULT
}

export function isAutoModeBlockedByFastMode(input: {
  disableFastMode: boolean
  fastMode: boolean
  isAntUser: boolean
  model: string
}): boolean {
  return (
    input.disableFastMode &&
    (input.fastMode ||
      (input.isAntUser && input.model.toLowerCase().includes('-fast')))
  )
}

export type AutoModeGateAvailability = {
  circuitBroken: boolean
  modelSupported: boolean
  carouselAvailable: boolean
  canEnterAuto: boolean
  unavailableReason: AutoModeUnavailableReason | null
}

export function isAutoModeCircuitBroken(input: {
  enabledState: AutoModeEnabledState
  disabledBySettings: boolean
}): boolean {
  return input.enabledState === 'disabled' || input.disabledBySettings
}

export function resolveAutoModeGateAvailability(input: {
  enabledState: AutoModeEnabledState
  disabledBySettings: boolean
  modelSupported: boolean
  hasOptedIn: boolean
}): AutoModeGateAvailability {
  const circuitBroken = isAutoModeCircuitBroken(input)
  const canEnterAuto = !circuitBroken && input.modelSupported
  return {
    circuitBroken,
    modelSupported: input.modelSupported,
    carouselAvailable:
      canEnterAuto &&
      (input.enabledState === 'enabled' || input.hasOptedIn),
    canEnterAuto,
    unavailableReason: getAutoModeUnavailableReason({
      disabledBySettings: input.disabledBySettings,
      circuitBroken: input.enabledState === 'disabled',
      modelSupported: input.modelSupported,
    }),
  }
}

export type AutoModeGateContextState = {
  mode: string
  prePlanMode?: string
  isAutoModeAvailable?: boolean
  hasStrippedDangerousRules: boolean
}

export type AutoModeKickOutTransition = 'none' | 'auto' | 'plan'

export function getAutoModeKickOutTransition(
  context: AutoModeGateContextState,
): AutoModeKickOutTransition {
  if (context.mode === 'auto') return 'auto'
  if (
    context.mode === 'plan' &&
    (context.prePlanMode === 'auto' || context.hasStrippedDangerousRules)
  ) {
    return 'plan'
  }
  return 'none'
}

export function shouldNotifyAutoModeUnavailable(input: {
  context: AutoModeGateContextState
  autoModeFlagCli: boolean
}): boolean {
  if (getAutoModeKickOutTransition(input.context) !== 'none') return true
  return input.autoModeFlagCli && input.context.isAutoModeAvailable === true
}
