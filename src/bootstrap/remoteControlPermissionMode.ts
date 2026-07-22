import { feature } from 'bun:bundle'
import {
  createRemoteControlPermissionModeHandler,
  type RemoteControlPermissionModeHandler,
} from '../application/bridge/handleRemoteControlPermissionMode.js'
import type { AppState } from '../state/AppStateStore.js'
import type { ToolPermissionContext } from '../Tool.js'
import type { PermissionMode } from '../types/permissions.js'
import { getAutoModeUnavailableNotification } from './autoModeGateNotification.js'
import {
  getAutoModeUnavailableReason,
  isAutoModeGateEnabled,
  transitionPermissionMode,
} from './permissionModeTransitions.js'
import { isBypassPermissionsModeDisabled } from '../utils/permissions/permissionSetup.js'
import { getLeaderToolUseConfirmQueue } from '../utils/swarm/leaderPermissionBridge.js'

/** Compose interactive bridge permission policy, state transition, and rechecks. */
export const handleInteractiveRemoteControlPermissionMode:
  RemoteControlPermissionModeHandler<PermissionMode, AppState> =
  createRemoteControlPermissionModeHandler<
    PermissionMode,
    AppState,
    ToolPermissionContext
  >({
    getContext: state => state.toolPermissionContext,
    setContext: (state, toolPermissionContext) => ({
      ...state,
      toolPermissionContext,
    }),
    isBypassDisabled: isBypassPermissionsModeDisabled,
    isClassifierFeatureEnabled: () =>
      feature('TRANSCRIPT_CLASSIFIER') ? true : false,
    isAutoModeGateEnabled,
    getAutoModeUnavailableNotification() {
      const reason = getAutoModeUnavailableReason()
      return reason ? getAutoModeUnavailableNotification(reason) : undefined
    },
    transitionContext(context, mode) {
      return {
        ...transitionPermissionMode(context.mode, mode, context),
        mode,
      }
    },
    schedulePermissionRecheck() {
      setImmediate(() => {
        getLeaderToolUseConfirmQueue()?.(currentQueue => {
          currentQueue.forEach(item => {
            void item.recheckPermission()
          })
          return currentQueue
        })
      })
    },
  })
