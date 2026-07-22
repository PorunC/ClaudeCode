import type {
  RemoteControlSystemInitAgent,
  RemoteControlSystemInitPublisher,
} from '../application/bridge/publishRemoteControlSystemInit.js'
import { publishRemoteControlSystemInit } from '../application/bridge/publishRemoteControlSystemInit.js'
import type { ReplBridgeHandle } from '../bridge/replBridge.js'
import {
  getSlashCommandToolSkills,
  isBridgeSafeCommand,
  type Command,
} from '../commands.js'
import {
  buildRemoteControlSystemInitMessage,
  sendRemoteControlSystemInitMessage,
} from '../infrastructure/bridge/remoteControlSystemInit.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'
import { getCwd } from '../utils/cwd.js'
import { logForDebugging } from '../utils/debug.js'
import { errorMessage } from '../utils/errors.js'

/** Compose the gate, metadata sources, SDK adapter, transport, and logging. */
export const publishInteractiveRemoteControlSystemInit:
  RemoteControlSystemInitPublisher<
    Command,
    RemoteControlSystemInitAgent,
    ReplBridgeHandle
  > = request => {
    if (
      !getFeatureValue_CACHED_MAY_BE_STALE(
        'tengu_bridge_system_init',
        false,
      )
    ) {
      return
    }

    void publishRemoteControlSystemInit(request, {
      loadSkills: () => getSlashCommandToolSkills(getCwd()),
      isCommandSafe: isBridgeSafeCommand,
      buildMessage: buildRemoteControlSystemInitMessage,
      sendMessage: sendRemoteControlSystemInitMessage,
      onError(error) {
        logForDebugging(
          `[bridge:repl] Failed to send system/init: ${errorMessage(error)}`,
          { level: 'error' },
        )
      },
    })
  }
