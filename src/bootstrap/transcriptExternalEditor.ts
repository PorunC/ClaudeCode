import { createOpenTranscriptInExternalEditor } from '../application/session/openTranscriptInExternalEditor.js'
import {
  createTranscriptExternalEditorFilePath,
  getTranscriptExternalEditorColumns,
  openTranscriptExternalEditorFile,
  writeTranscriptExternalEditorFile,
} from '../infrastructure/session/transcriptExternalEditor.js'
import type { Tools } from '../Tool.js'
import type { Message } from '../types/message.js'
import { renderMessagesToPlainText } from '../utils/exportRenderer.js'

/** Compose transcript rendering with terminal, file, and editor adapters. */
export const openInteractiveTranscriptInExternalEditor =
  createOpenTranscriptInExternalEditor<Message[], Tools>({
    getRenderColumns: getTranscriptExternalEditorColumns,
    renderConversation: renderMessagesToPlainText,
    createFilePath: createTranscriptExternalEditorFilePath,
    writeFile: writeTranscriptExternalEditorFile,
    openFile: openTranscriptExternalEditorFile,
  })
