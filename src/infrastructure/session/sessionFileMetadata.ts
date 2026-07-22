import { readdir, stat } from 'fs/promises'
import { basename, join } from 'path'
import { logForDebugging } from '../../utils/debug.js'
import { validateUuid } from '../../utils/uuid.js'

export type SessionFileMetadata = {
  path: string
  mtime: number
  ctime: number
  size: number
}

/** Read valid UUID-named JSONL session files and their filesystem metadata. */
export async function getSessionFilesWithMtime(
  projectDirectory: string,
): Promise<Map<string, SessionFileMetadata>> {
  const sessionFiles = new Map<string, SessionFileMetadata>()
  let entries: Awaited<ReturnType<typeof readdir>>
  try {
    entries = await readdir(projectDirectory, { withFileTypes: true })
  } catch {
    return sessionFiles
  }

  const candidates: Array<{ sessionId: string; filePath: string }> = []
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue
    const sessionId = validateUuid(basename(entry.name, '.jsonl'))
    if (!sessionId) continue
    candidates.push({
      sessionId,
      filePath: join(projectDirectory, entry.name),
    })
  }

  await Promise.all(
    candidates.map(async ({ sessionId, filePath }) => {
      try {
        const file = await stat(filePath)
        sessionFiles.set(sessionId, {
          path: filePath,
          mtime: file.mtime.getTime(),
          ctime: file.birthtime.getTime(),
          size: file.size,
        })
      } catch {
        logForDebugging(`Failed to stat session file: ${filePath}`)
      }
    }),
  )

  return sessionFiles
}
