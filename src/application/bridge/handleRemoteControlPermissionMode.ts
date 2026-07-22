import {
  getRemoteControlAutoModeError,
  getRemoteControlBypassModeError,
} from '../../domain/permissions/remoteControlMode.js'

export type RemoteControlPermissionModeContext<Mode extends string> = Readonly<{
  mode: Mode
  isBypassPermissionsModeAvailable: boolean
}>

export type RemoteControlPermissionModeRequest<
  Mode extends string,
  State,
> = Readonly<{
  mode: Mode
  getState(): State
  updateState(updater: (state: State) => State): void
}>

export type RemoteControlPermissionModeResult =
  | Readonly<{ ok: true }>
  | Readonly<{ ok: false; error: string }>

export type RemoteControlPermissionModeHandler<
  Mode extends string,
  State,
> = (
  request: RemoteControlPermissionModeRequest<Mode, State>,
) => RemoteControlPermissionModeResult

export type RemoteControlPermissionModeDependencies<
  Mode extends string,
  State,
  Context extends RemoteControlPermissionModeContext<Mode>,
> = Readonly<{
  getContext(state: State): Context
  setContext(state: State, context: Context): State
  isBypassDisabled(): boolean
  isClassifierFeatureEnabled(): boolean
  isAutoModeGateEnabled(): boolean
  getAutoModeUnavailableNotification(): string | undefined
  transitionContext(context: Context, mode: Mode): Context
  schedulePermissionRecheck(): void
}>

/** Apply one bridge permission-mode request over explicit state and policy ports. */
export function createRemoteControlPermissionModeHandler<
  Mode extends string,
  State,
  Context extends RemoteControlPermissionModeContext<Mode>,
>(
  dependencies: RemoteControlPermissionModeDependencies<Mode, State, Context>,
): RemoteControlPermissionModeHandler<Mode, State> {
  return request => {
    if (request.mode === 'bypassPermissions') {
      const disabledByConfiguration = dependencies.isBypassDisabled()
      if (disabledByConfiguration) {
        return {
          ok: false,
          error: getRemoteControlBypassModeError({
            disabledByConfiguration,
            availableForSession: true,
          })!,
        }
      }

      const context = dependencies.getContext(request.getState())
      const error = getRemoteControlBypassModeError({
        disabledByConfiguration,
        availableForSession: context.isBypassPermissionsModeAvailable,
      })
      if (error) return { ok: false, error }
    }

    if (
      request.mode === 'auto' &&
      dependencies.isClassifierFeatureEnabled() &&
      !dependencies.isAutoModeGateEnabled()
    ) {
      return {
        ok: false,
        error: getRemoteControlAutoModeError(
          dependencies.getAutoModeUnavailableNotification(),
        ),
      }
    }

    request.updateState(state => {
      const context = dependencies.getContext(state)
      if (context.mode === request.mode) return state
      return dependencies.setContext(
        state,
        dependencies.transitionContext(context, request.mode),
      )
    })
    dependencies.schedulePermissionRecheck()
    return { ok: true }
  }
}
