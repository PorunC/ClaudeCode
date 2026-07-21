import { createMemoryEditorUseCase } from '../application/memory/editMemoryFile.js'
import {
  editMemoryFile,
  ensureMemoryDirectory,
  ensureMemoryFile,
  getMemoryEditorEnvironment,
} from '../infrastructure/memory/memoryFileEditor.js'
import { getMemoryDisplayPath } from '../infrastructure/memory/memoryPath.js'
import { createMemoryCommandCall } from '../presentation/commands/memory.js'
import {
  clearMemoryFileCaches,
  getMemoryFiles,
} from '../utils/claudemd.js'
import { getClaudeConfigHomeDir } from '../utils/envUtils.js'
import { logError } from '../utils/log.js'

const memoryEditor = createMemoryEditorUseCase({
  clearMemoryFileCaches,
  primeMemoryFiles: getMemoryFiles,
  getConfigHomeDirectory: getClaudeConfigHomeDir,
  ensureDirectory: ensureMemoryDirectory,
  ensureFile: ensureMemoryFile,
  editFile: editMemoryFile,
  getEditorEnvironment: getMemoryEditorEnvironment,
  getDisplayPath: getMemoryDisplayPath,
  logError,
})

/** Production binding for the `/memory` file editing flow. */
export const call = createMemoryCommandCall(memoryEditor)
