import {
  createInteractiveRemoteControlModelHandler,
  type InteractiveRemoteControlModelHandler,
} from '../application/model/setControlModel.js'
import { setMainLoopModelOverride } from './state.js'
import type { AppState } from '../state/AppStateStore.js'

/** Compose interactive bridge model control with global and AppState ports. */
export const handleInteractiveRemoteControlModel:
  InteractiveRemoteControlModelHandler<AppState> =
  createInteractiveRemoteControlModelHandler<AppState>({
    setModelOverride: setMainLoopModelOverride,
    getSessionModel: state => state.mainLoopModelForSession,
    setSessionModel: (state, mainLoopModelForSession) => ({
      ...state,
      mainLoopModelForSession,
    }),
  })
