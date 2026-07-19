export type AutoModeUnavailableReason =
  | 'settings'
  | 'circuit-breaker'
  | 'model'

export type ClassifierModeTransition =
  | 'enter-plan'
  | 'activate'
  | 'deactivate'
  | 'none'

export function getClassifierModeTransition(input: {
  fromMode: string
  toMode: string
  autoModeActive: boolean
}): ClassifierModeTransition {
  if (input.toMode === 'plan' && input.fromMode !== 'plan') {
    return 'enter-plan'
  }

  const fromUsesClassifier =
    input.fromMode === 'auto' ||
    (input.fromMode === 'plan' && input.autoModeActive)
  const toUsesClassifier = input.toMode === 'auto'
  if (toUsesClassifier && !fromUsesClassifier) return 'activate'
  if (fromUsesClassifier && !toUsesClassifier) return 'deactivate'
  return 'none'
}

export type PlanModeEntryTransition =
  | 'unchanged'
  | 'keep-auto'
  | 'deactivate-auto'
  | 'activate-auto'
  | 'plain'

export function getPlanModeEntryTransition(input: {
  currentMode: string
  classifierEnabled: boolean
  useAutoMode: boolean
}): PlanModeEntryTransition {
  if (input.currentMode === 'plan') return 'unchanged'
  if (!input.classifierEnabled) return 'plain'
  if (input.currentMode === 'auto') {
    return input.useAutoMode ? 'keep-auto' : 'deactivate-auto'
  }
  if (input.useAutoMode && input.currentMode !== 'bypassPermissions') {
    return 'activate-auto'
  }
  return 'plain'
}

export type PlanAutoModeReconciliation =
  | 'none'
  | 'restrip'
  | 'activate'
  | 'deactivate'

export function getPlanAutoModeReconciliation(input: {
  mode: string
  prePlanMode: string | undefined
  wantAutoMode: boolean
  autoModeActive: boolean
}): PlanAutoModeReconciliation {
  if (input.mode !== 'plan') return 'none'
  if (input.prePlanMode === 'bypassPermissions') return 'none'
  if (input.wantAutoMode && input.autoModeActive) return 'restrip'
  if (!input.wantAutoMode && !input.autoModeActive) return 'none'
  return input.wantAutoMode ? 'activate' : 'deactivate'
}

export function getAutoModeUnavailableReason(input: {
  disabledBySettings: boolean
  circuitBroken: boolean
  modelSupported: boolean
}): AutoModeUnavailableReason | null {
  if (input.disabledBySettings) return 'settings'
  if (input.circuitBroken) return 'circuit-breaker'
  if (!input.modelSupported) return 'model'
  return null
}
