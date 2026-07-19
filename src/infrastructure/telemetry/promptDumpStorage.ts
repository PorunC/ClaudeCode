import { createHash } from 'crypto'
import { promises as fs } from 'fs'
import { dirname } from 'path'

export type PromptDumpFileDependencies = {
  mkdir(path: string): Promise<unknown>
  appendFile(path: string, content: string): Promise<unknown>
}

const defaultFileDependencies: PromptDumpFileDependencies = {
  mkdir: path => fs.mkdir(path, { recursive: true }),
  appendFile: (path, content) => fs.appendFile(path, content),
}

export function hashPromptDumpString(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

/** Append response output without creating its parent directory. */
export function appendPromptDumpResponse(
  filePath: string,
  content: string,
): Promise<unknown> {
  return fs.appendFile(filePath, content)
}

/** Append request entries after lazily creating the dump directory. */
export function appendPromptDumpEntries(
  filePath: string,
  entries: string[],
  dependencies: PromptDumpFileDependencies = defaultFileDependencies,
): void {
  if (entries.length === 0) return

  dependencies
    .mkdir(dirname(filePath))
    .then(() =>
      dependencies.appendFile(filePath, entries.join('\n') + '\n'),
    )
    .catch(() => {})
}

export type PromptDumpResponseDependencies = {
  parseJson(value: string): unknown
  serializeJson(value: unknown): string
  appendFile(path: string, content: string): Promise<unknown>
}

/** Capture a cloned JSON or SSE response without affecting the live response. */
export async function capturePromptDumpResponse(
  response: Response,
  timestamp: string,
  filePath: string,
  dependencies: PromptDumpResponseDependencies,
): Promise<void> {
  try {
    const isStreaming = response.headers
      .get('content-type')
      ?.includes('text/event-stream')

    let data: unknown
    if (isStreaming && response.body) {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
        }
      } finally {
        reader.releaseLock()
      }

      const chunks: unknown[] = []
      for (const event of buffer.split('\n\n')) {
        for (const line of event.split('\n')) {
          if (line.startsWith('data: ') && line !== 'data: [DONE]') {
            try {
              chunks.push(dependencies.parseJson(line.slice(6)))
            } catch {
              // Ignore malformed SSE chunks.
            }
          }
        }
      }
      data = { stream: true, chunks }
    } else {
      data = await response.json()
    }

    await dependencies.appendFile(
      filePath,
      dependencies.serializeJson({
        type: 'response',
        timestamp,
        data,
      }) + '\n',
    )
  } catch {
    // Response capture is best-effort debug tooling.
  }
}
