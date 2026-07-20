import { listContextFilesUseCase } from '../../bootstrap/filesCommand.js'
import { runFilesCommand } from '../../presentation/commands/files.js'
import type { LocalCommandCall } from '../../types/command.js'

/** Compatibility composition point for the lazy-loaded `/files` command. */
export const call: LocalCommandCall = (_args, context) =>
  runFilesCommand(listContextFilesUseCase, context.readFileState)
