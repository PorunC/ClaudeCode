/* eslint-disable custom-rules/no-sync-fs -- synchronous transcript compatibility adapter */
import { closeSync, fstatSync, openSync, readSync } from 'fs'
import { dirname } from 'path'
import type { FsOperations } from '../filesystem/fsProvider.js'

export type SyncTranscriptFileDependencies = {
  getFileSystem(): Pick<FsOperations, 'appendFileSync' | 'mkdirSync'>
  stringify(value: unknown): string
}

/** Append one JSONL entry, creating its parent directory after write failure. */
export function appendTranscriptEntrySync(
  dependencies: SyncTranscriptFileDependencies,
  fullPath: string,
  entry: Record<string, unknown>,
): void {
  const fileSystem = dependencies.getFileSystem()
  const line = dependencies.stringify(entry) + '\n'
  try {
    fileSystem.appendFileSync(fullPath, line, { mode: 0o600 })
  } catch {
    fileSystem.mkdirSync(dirname(fullPath), { mode: 0o700 })
    fileSystem.appendFileSync(fullPath, line, { mode: 0o600 })
  }
}

/** Read a bounded file tail, returning an empty string after any I/O failure. */
export function readTranscriptTailSync(
  fullPath: string,
  maxBytes: number,
): string {
  let fd: number | undefined
  try {
    fd = openSync(fullPath, 'r')
    const stat = fstatSync(fd)
    const tailOffset = Math.max(0, stat.size - maxBytes)
    const buffer = Buffer.allocUnsafe(
      Math.min(maxBytes, stat.size - tailOffset),
    )
    const bytesRead = readSync(fd, buffer, 0, buffer.length, tailOffset)
    return buffer.toString('utf8', 0, bytesRead)
  } catch {
    return ''
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd)
      } catch {
        // Cleanup failure must not replace the tail reader's return contract.
      }
    }
  }
}
/* eslint-enable custom-rules/no-sync-fs */
