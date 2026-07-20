import { addDirWorkspaceDirectoryUseCase } from '../../bootstrap/workspaceDirectory.js'
import { runAddDirCommand } from '../../presentation/commands/addDir.js'
import type { LocalJSXCommandCall } from '../../types/command.js'

/** Compatibility composition point for the lazy-loaded `/add-dir` command. */
export const call: LocalJSXCommandCall = (onDone, context, args) =>
  runAddDirCommand(
    addDirWorkspaceDirectoryUseCase,
    onDone,
    context,
    args,
  )
