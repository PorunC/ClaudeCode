import { createExportConversationUseCase } from '../application/export/exportConversation.js'
import { extractFirstPrompt } from '../domain/export/exportFilename.js'
import { copyTextToTerminalClipboard } from '../infrastructure/copy/copyOutput.js'
import {
  resolveExportFilePath,
  writeExportFile,
} from '../infrastructure/export/exportFile.js'
import { createExportCommandCall } from '../presentation/commands/export.js'
import type { Tools } from '../Tool.js'
import type { Message } from '../types/message.js'
import { renderMessagesToPlainText } from '../utils/exportRenderer.js'

const exportConversation = createExportConversationUseCase<
  Message[],
  Tools
>({
  renderConversation: renderMessagesToPlainText,
  extractFirstPrompt,
  now: () => new Date(),
  resolveFilePath: resolveExportFilePath,
  writeFile: writeExportFile,
  copyToClipboard: copyTextToTerminalClipboard,
})

/** Production command binding for export rendering and delivery. */
export const call = createExportCommandCall(exportConversation)
