import { writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { openFileInExternalEditor } from '../../utils/editor.js'

export function getTranscriptExternalEditorColumns(
  stdoutColumns: number | undefined = process.stdout.columns,
): number {
  return Math.max(80, (stdoutColumns ?? 80) - 6)
}

export function createTranscriptExternalEditorFilePath(
  tempDirectory: string = tmpdir(),
  timestamp: number = Date.now(),
): string {
  return join(tempDirectory, `cc-transcript-${timestamp}.txt`)
}

export function writeTranscriptExternalEditorFile(
  filePath: string,
  content: string,
): Promise<void> {
  return writeFile(filePath, content)
}

export function openTranscriptExternalEditorFile(
  filePath: string,
): boolean {
  return openFileInExternalEditor(filePath)
}
