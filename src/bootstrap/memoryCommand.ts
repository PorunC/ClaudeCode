import { createMemoryFileOptionsUseCase } from '../application/memory/buildMemoryFileOptions.js'
import { createMemoryEditorUseCase } from '../application/memory/editMemoryFile.js'
import { createMemorySelectorUseCase } from '../application/memory/memoryFileSelector.js'
import {
  editMemoryFile,
  ensureMemoryDirectory,
  ensureMemoryFile,
  getMemoryEditorEnvironment,
} from '../infrastructure/memory/memoryFileEditor.js'
import { createMemoryFileSelectionQuery } from '../infrastructure/memory/memoryFileSelection.js'
import { getMemoryDisplayPath } from '../infrastructure/memory/memoryPath.js'
import {
  ensureMemorySelectorFolder,
  isAutoDreamEnabled,
  isAutoMemoryEnabled,
  openMemorySelectorFolder,
  readLastConsolidatedAt,
  setAutoDreamEnabled,
  setAutoMemoryEnabled,
  trackAutoDreamToggle,
  trackAutoMemoryToggle,
} from '../infrastructure/memory/memoryFileSelector.js'
import { createMemoryCommandCall } from '../presentation/commands/memory.js'
import {
  clearMemoryFileCaches,
  getMemoryFiles,
} from '../utils/claudemd.js'
import { getClaudeConfigHomeDir } from '../utils/envUtils.js'
import { getDisplayPath } from '../utils/file.js'
import { logError } from '../utils/log.js'
import { projectIsInGitRepo } from '../utils/memory/versions.js'
import { memoryFolderOptions } from './memoryFolderOptions.js'
import { getOriginalCwd } from './state.js'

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

const memorySelector = createMemorySelectorUseCase({
  ensureFolder: ensureMemorySelectorFolder,
  openFolder: openMemorySelectorFolder,
  setAutoMemoryEnabled,
  trackAutoMemoryToggle,
  setAutoDreamEnabled,
  trackAutoDreamToggle,
  isAutoMemoryEnabled,
  isAutoDreamEnabled,
  readLastConsolidatedAt,
})

const memoryFiles = createMemoryFileSelectionQuery({
  getFiles: getMemoryFiles,
  getConfigHomeDirectory: getClaudeConfigHomeDir,
  getOriginalCwd,
  getDisplayPath,
  isProjectInGitRepo: projectIsInGitRepo,
})

const memoryFileOptions = createMemoryFileOptionsUseCase(memoryFiles)

/** Production binding for the `/memory` file editing flow. */
export const call = createMemoryCommandCall(
  memoryEditor,
  memorySelector,
  memoryFiles,
  memoryFileOptions,
  memoryFolderOptions,
)
