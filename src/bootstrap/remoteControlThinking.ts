import {
  createInteractiveRemoteControlThinkingHandler,
  type InteractiveRemoteControlThinkingHandler,
} from '../application/thinking/setMaxThinkingTokens.js'
import type { AppState } from '../state/AppStateStore.js'

/** Compose interactive bridge thinking control with its AppState projection. */
export const handleInteractiveRemoteControlThinking:
  InteractiveRemoteControlThinkingHandler<AppState> =
  createInteractiveRemoteControlThinkingHandler<AppState>({
    getThinkingEnabled: state => state.thinkingEnabled,
    setThinkingEnabled: (state, thinkingEnabled) => ({
      ...state,
      thinkingEnabled,
    }),
  })
