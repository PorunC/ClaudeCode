import { readFile, stat } from 'fs/promises'
import {
  getTranscriptPath,
  MAX_TRANSCRIPT_READ_BYTES,
} from '../../utils/sessionStorage.js'

export type TranscriptShareFileDependencies = Readonly<{
  getTranscriptPath(): string
  stat(path: string): Promise<{ size: number }>
  readFile(path: string): Promise<string>
  logWarning(message: string): void
}>

const defaultDependencies: TranscriptShareFileDependencies = {
  getTranscriptPath,
  stat: path => stat(path),
  readFile: path => readFile(path, 'utf-8'),
  logWarning: () => {},
}

/** Read the bounded raw JSONL transcript used by transcript sharing. */
export async function loadRawTranscriptForSharing(
  overrides: Partial<TranscriptShareFileDependencies> = {},
): Promise<string | undefined> {
  const dependencies = { ...defaultDependencies, ...overrides }
  try {
    const transcriptPath = dependencies.getTranscriptPath()
    const { size } = await dependencies.stat(transcriptPath)
    if (size > MAX_TRANSCRIPT_READ_BYTES) {
      dependencies.logWarning(
        `Skipping raw transcript read: file too large (${size} bytes)`,
      )
      return undefined
    }
    return await dependencies.readFile(transcriptPath)
  } catch {
    return undefined
  }
}
