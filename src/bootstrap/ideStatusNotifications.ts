import { createIdeStatusNotificationUseCases } from '../application/ide/statusNotifications.js'
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js'
import { detectIDEs } from './ideConnectionDiscovery.js'
import { isSupportedTerminal } from './ideTerminal.js'
import { getIsRemoteMode } from './state.js'

export const ideStatusNotificationUseCases =
  createIdeStatusNotificationUseCases({
    isRemoteMode: getIsRemoteMode,
    isSupportedTerminal,
    getHintShownCount: () =>
      getGlobalConfig().ideHintShownCount ?? 0,
    detectIdes: () => detectIDEs(true),
    incrementHintShownCount: () => {
      saveGlobalConfig(current => ({
        ...current,
        ideHintShownCount:
          (current.ideHintShownCount ?? 0) + 1,
      }))
    },
  })
