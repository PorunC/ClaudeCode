import { expect, test } from 'bun:test'
import type { ToolUseContext } from '../Tool.js'
import * as legacy from '../utils/attachments.js'
import { createFileStateCacheWithSizeLimit } from '../utils/fileStateCache.js'

test('changed-file attachment facade preserves the empty-cache fast path', async () => {
  const context = {
    readFileState: createFileStateCacheWithSizeLimit(10),
    getAppState: () => {
      throw new Error('empty cache must not read app state')
    },
  } as unknown as ToolUseContext

  expect(await legacy.getChangedFiles(context)).toEqual([])
})
