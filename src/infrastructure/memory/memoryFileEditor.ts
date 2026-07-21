import { mkdir, writeFile } from 'fs/promises'
import type { MemoryEditorEnvironment } from '../../application/memory/editMemoryFile.js'
import { getErrnoCode } from '../../utils/errors.js'
import { editFileInEditor } from '../../utils/promptEditor.js'

export async function ensureMemoryDirectory(path: string): Promise<void> {
  await mkdir(path, { recursive: true })
}

/** Exclusively create a memory file while preserving existing contents. */
export async function ensureMemoryFile(path: string): Promise<void> {
  try {
    await writeFile(path, '', { encoding: 'utf8', flag: 'wx' })
  } catch (error) {
    if (getErrnoCode(error) === 'EEXIST') return
    throw error
  }
}

/** Open the file with the established Ink-aware editor adapter. */
export function editMemoryFile(path: string): void {
  editFileInEditor(path)
}

export function getMemoryEditorEnvironment(): MemoryEditorEnvironment {
  if (process.env.VISUAL) {
    return { source: '$VISUAL', value: process.env.VISUAL }
  }
  if (process.env.EDITOR) {
    return { source: '$EDITOR', value: process.env.EDITOR }
  }
  return { source: 'default', value: '' }
}
