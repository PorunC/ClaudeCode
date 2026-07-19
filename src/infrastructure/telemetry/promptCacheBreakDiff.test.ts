import { describe, expect, test } from 'bun:test'
import { writePromptCacheBreakDiff } from './promptCacheBreakDiff.js'

describe('prompt-cache-break diff adapter', () => {
  test('preserves random path, directory, patch, and write ordering', async () => {
    const order: string[] = []
    const randomValues = [0, 1 / 36, 2 / 36, 3 / 36]
    let randomIndex = 0
    let tempReads = 0

    const path = await writePromptCacheBreakDiff(
      'before content',
      'after content',
      () => {
        tempReads += 1
        return '/tmp/claude-cache'
      },
      {
        random: () => randomValues[randomIndex++]!,
        async mkdir(directory) {
          order.push(`mkdir:${directory}`)
        },
        async writeFile(filePath, content) {
          order.push(`write:${filePath}:${content}`)
        },
        createPatch(fileName, oldText, newText, oldHeader, newHeader) {
          order.push(
            `patch:${fileName}:${oldText}:${newText}:${oldHeader}:${newHeader}`,
          )
          return 'patch content'
        },
      },
    )

    expect(path).toBe('/tmp/claude-cache/cache-break-abcd.diff')
    expect(tempReads).toBe(2)
    expect(order).toEqual([
      'mkdir:/tmp/claude-cache',
      'patch:prompt-state:before content:after content:before:after',
      'write:/tmp/claude-cache/cache-break-abcd.diff:patch content',
    ])
  })

  test('returns undefined for path, directory, patch, or write failures', async () => {
    const failingRuntime = {
      random: () => 0,
      async mkdir() {
        throw new Error('mkdir failed')
      },
      async writeFile() {},
      createPatch: () => 'patch',
    }
    await expect(
      writePromptCacheBreakDiff(
        'before',
        'after',
        () => '/tmp/cache',
        failingRuntime,
      ),
    ).resolves.toBeUndefined()

    await expect(
      writePromptCacheBreakDiff(
        'before',
        'after',
        () => {
          throw new Error('path failed')
        },
        failingRuntime,
      ),
    ).resolves.toBeUndefined()
  })
})
