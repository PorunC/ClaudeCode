import type { ListContextFilesUseCase } from '../../application/context/listContextFiles.js'
import type { LocalCommandResult } from '../../types/command.js'

export function formatContextFiles(files: readonly string[]): LocalCommandResult {
  if (files.length === 0) {
    return { type: 'text', value: 'No files in context' }
  }
  return {
    type: 'text',
    value: `Files in context:\n${files.join('\n')}`,
  }
}

/** Invoke `/files` and format the established terminal response. */
export async function runFilesCommand<Cache>(
  listContextFiles: ListContextFilesUseCase<Cache>,
  cache: Cache | undefined,
): Promise<LocalCommandResult> {
  return formatContextFiles(listContextFiles(cache))
}
