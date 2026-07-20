import { randomUUID, type UUID } from 'crypto'
import { mkdir, readFile, writeFile } from 'fs/promises'
import type { LoadedBranchTranscript } from '../../application/session/branchConversation.js'
import type { Entry } from '../../types/logs.js'
import { parseJSONL } from '../../utils/json.js'
import { jsonStringify } from '../../utils/slowOperations.js'

export function createBranchSessionId(): UUID {
  return randomUUID()
}

export function ensureBranchProjectDirectory(
  path: string,
): Promise<string | undefined> {
  return mkdir(path, { recursive: true, mode: 0o700 })
}

export async function loadBranchTranscript(
  path: string,
): Promise<LoadedBranchTranscript> {
  let content: Buffer
  try {
    content = await readFile(path)
  } catch {
    return { kind: 'unreadable' }
  }

  if (content.length === 0) return { kind: 'empty' }
  return { kind: 'loaded', entries: parseJSONL<Entry>(content) }
}

export async function saveBranchTranscript(
  path: string,
  entries: readonly Entry[],
): Promise<void> {
  const content = entries.map(entry => jsonStringify(entry)).join('\n') + '\n'
  await writeFile(path, content, {
    encoding: 'utf8',
    mode: 0o600,
  })
}
