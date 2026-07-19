import {
  getAutoModeKickOutTransition,
  isAutoModeBlockedByFastMode,
  isAutoModeCircuitBroken,
  parseAutoModeEnabledState,
  resolveAutoModeGateAvailability,
  shouldNotifyAutoModeUnavailable,
  type AutoModeEnabledState,
} from '../../domain/permissions/autoModeGate.js'
import type { AutoModeUnavailableReason } from '../../domain/permissions/permissionModeTransitions.js'

export type AutoModeGateConfig = {
  enabled?: AutoModeEnabledState
  disableFastMode?: boolean
}

export type AutoModeGateContext = {
  readonly mode: string
  readonly prePlanMode?: string
  readonly isAutoModeAvailable?: boolean
  readonly strippedDangerousRules?: unknown
}

export type AutoModeGateCheckResult<Context extends AutoModeGateContext> = {
  updateContext: (context: Context) => Context
  notification?: string
}

export type VerifyAutoModeGateDependencies<
  Context extends AutoModeGateContext,
> = {
  readAutoModeConfig(): Promise<AutoModeGateConfig | null | undefined>
  isDisabledBySettings(): boolean
  setCircuitBroken(broken: boolean): void
  getMainModel(): string
  modelSupportsAutoMode(model: string): boolean
  isAntUser(): boolean
  hasAutoModeOptIn(): boolean
  getAutoModeFlagCli(): boolean
  setAutoModeActive(active: boolean): void
  markAutoModeExitAttachment(needed: boolean): void
  restoreDangerousPermissions(context: Context): Context
  setModeToDefault(context: Context): Context
  formatUnavailableNotification(reason: AutoModeUnavailableReason): string
  logDebug(message: string, options?: { level: 'warn' }): void
}

function contextState(context: AutoModeGateContext) {
  return {
    mode: context.mode,
    prePlanMode: context.prePlanMode,
    isAutoModeAvailable: context.isAutoModeAvailable,
    hasStrippedDangerousRules: !!context.strippedDangerousRules,
  }
}

/** Verify the fresh gate while deferring context mutation until state commit. */
export async function verifyAutoModeGateAccess<
  Context extends AutoModeGateContext,
>(
  currentContext: Context,
  fastMode: boolean | undefined,
  dependencies: VerifyAutoModeGateDependencies<Context>,
): Promise<AutoModeGateCheckResult<Context>> {
  const autoModeConfig = await dependencies.readAutoModeConfig()
  const enabledState = parseAutoModeEnabledState(autoModeConfig?.enabled)
  const disabledBySettings = dependencies.isDisabledBySettings()
  dependencies.setCircuitBroken(
    isAutoModeCircuitBroken({ enabledState, disabledBySettings }),
  )

  const mainModel = dependencies.getMainModel()
  const disableFastMode = !!autoModeConfig?.disableFastMode
  const isAntUser =
    disableFastMode && !fastMode ? dependencies.isAntUser() : false
  const disableFastModeBreakerFires = isAutoModeBlockedByFastMode({
    disableFastMode,
    fastMode: !!fastMode,
    isAntUser,
    model: mainModel,
  })
  const modelSupported =
    dependencies.modelSupportsAutoMode(mainModel) &&
    !disableFastModeBreakerFires
  let availability = resolveAutoModeGateAvailability({
    enabledState,
    disabledBySettings,
    modelSupported,
    hasOptedIn: false,
  })
  if (enabledState === 'opt-in' && availability.canEnterAuto) {
    availability = resolveAutoModeGateAvailability({
      enabledState,
      disabledBySettings,
      modelSupported,
      hasOptedIn: dependencies.hasAutoModeOptIn(),
    })
  }
  dependencies.logDebug(
    `[auto-mode] verifyAutoModeGateAccess: enabledState=${enabledState} disabledBySettings=${disabledBySettings} model=${mainModel} modelSupported=${availability.modelSupported} disableFastModeBreakerFires=${disableFastModeBreakerFires} carouselAvailable=${availability.carouselAvailable} canEnterAuto=${availability.canEnterAuto}`,
  )

  // Notification intent belongs to the starting snapshot. The returned
  // transform applies gate effects to whichever context is current later.
  const autoModeFlagCli = dependencies.getAutoModeFlagCli()
  const setAvailable = (context: Context, available: boolean): Context => {
    if (context.isAutoModeAvailable !== available) {
      dependencies.logDebug(
        `[auto-mode] verifyAutoModeGateAccess setAvailable: ${context.isAutoModeAvailable} -> ${available}`,
      )
    }
    return context.isAutoModeAvailable === available
      ? context
      : ({ ...context, isAutoModeAvailable: available } as Context)
  }

  if (availability.canEnterAuto) {
    return {
      updateContext: context =>
        setAvailable(context, availability.carouselAvailable),
    }
  }

  const reason = availability.unavailableReason!
  if (reason === 'settings') {
    dependencies.logDebug('auto mode disabled: disableAutoMode in settings', {
      level: 'warn',
    })
  } else if (reason === 'circuit-breaker') {
    dependencies.logDebug(
      'auto mode disabled: tengu_auto_mode_config.enabled === "disabled" (circuit breaker)',
      { level: 'warn' },
    )
  } else {
    dependencies.logDebug(
      `auto mode disabled: model ${dependencies.getMainModel()} does not support auto mode`,
      { level: 'warn' },
    )
  }
  const notification = dependencies.formatUnavailableNotification(reason)

  const kickOutOfAutoIfNeeded = (context: Context): Context => {
    const transition = getAutoModeKickOutTransition(contextState(context))
    dependencies.logDebug(
      `[auto-mode] kickOutOfAutoIfNeeded applying: ctx.mode=${context.mode} ctx.prePlanMode=${context.prePlanMode} reason=${reason}`,
    )
    if (transition === 'none') return setAvailable(context, false)

    dependencies.setAutoModeActive(false)
    dependencies.markAutoModeExitAttachment(true)
    if (transition === 'auto') {
      return {
        ...dependencies.setModeToDefault(
          dependencies.restoreDangerousPermissions(context),
        ),
        isAutoModeAvailable: false,
      } as Context
    }
    return {
      ...dependencies.restoreDangerousPermissions(context),
      prePlanMode:
        context.prePlanMode === 'auto' ? 'default' : context.prePlanMode,
      isAutoModeAvailable: false,
    } as Context
  }

  return {
    updateContext: kickOutOfAutoIfNeeded,
    notification: shouldNotifyAutoModeUnavailable({
      context: contextState(currentContext),
      autoModeFlagCli,
    })
      ? notification
      : undefined,
  }
}
