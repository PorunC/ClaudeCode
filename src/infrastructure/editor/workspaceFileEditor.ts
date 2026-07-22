import { resolve } from 'path'
import { getCwd } from '../../utils/cwd.js'
import { openFileInExternalEditor } from '../../utils/editor.js'

export function resolveWorkspaceFilePath(
  filePath: string,
  cwd: string = getCwd(),
): string {
  return resolve(cwd, filePath)
}

export function openWorkspaceFileInExternalEditor(
  filePath: string,
  line?: number,
): boolean {
  return openFileInExternalEditor(
    resolveWorkspaceFilePath(filePath),
    line,
  )
}
