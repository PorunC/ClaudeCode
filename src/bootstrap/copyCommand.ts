import { createCopyAssistantResponseUseCase } from '../application/commands/copyAssistantResponse.js'
import {
  copyTextToTerminalClipboard,
  writeCopyFallbackFile,
} from '../infrastructure/copy/copyOutput.js'
import { logEvent } from '../services/analytics/index.js'
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js'

/** Production binding for the copy command workflow. */
export const copyAssistantResponseUseCase =
  createCopyAssistantResponseUseCase({
    isFullResponseCopyEnabled: () =>
      getGlobalConfig().copyFullResponse,
    enableFullResponseCopy: () =>
      saveGlobalConfig(config => ({
        ...config,
        copyFullResponse: true,
      })),
    copyToClipboard: copyTextToTerminalClipboard,
    writeToFile: writeCopyFallbackFile,
    trackCopy: properties => logEvent('tengu_copy', properties),
  })
