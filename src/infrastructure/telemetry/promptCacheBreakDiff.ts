import { createPatch } from 'diff'
import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'

const SUFFIX_CHARACTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'

export type PromptCacheBreakDiffRuntime = {
  random(): number
  mkdir(path: string): Promise<unknown>
  writeFile(path: string, content: string): Promise<unknown>
  createPatch(
    fileName: string,
    oldText: string,
    newText: string,
    oldHeader: string,
    newHeader: string,
  ): string
}

const defaultRuntime: PromptCacheBreakDiffRuntime = {
  random: Math.random,
  mkdir: path => mkdir(path, { recursive: true }),
  writeFile: (path, content) => writeFile(path, content),
  createPatch,
}

/** Persist a best-effort unified diff for an observed prompt cache break. */
export async function writePromptCacheBreakDiff(
  previousContent: string,
  currentContent: string,
  getTempDirectory: () => string,
  runtime: PromptCacheBreakDiffRuntime = defaultRuntime,
): Promise<string | undefined> {
  try {
    let suffix = ''
    for (let index = 0; index < 4; index += 1) {
      suffix +=
        SUFFIX_CHARACTERS[
          Math.floor(runtime.random() * SUFFIX_CHARACTERS.length)
        ]
    }
    const diffPath = join(
      getTempDirectory(),
      `cache-break-${suffix}.diff`,
    )
    await runtime.mkdir(getTempDirectory())
    const patch = runtime.createPatch(
      'prompt-state',
      previousContent,
      currentContent,
      'before',
      'after',
    )
    await runtime.writeFile(diffPath, patch)
    return diffPath
  } catch {
    return undefined
  }
}
