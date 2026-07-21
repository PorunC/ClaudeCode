import { expect, test } from 'bun:test'
import { createCloseAllIdeDiffTabs } from './rpcClient.js'

test('maps close-all-diffs to the established IDE RPC contract', async () => {
  const calls: unknown[][] = []
  const closeAllIdeDiffTabs = createCloseAllIdeDiffTabs<string>(
    async (...args) => {
      calls.push(args)
    },
  )

  await closeAllIdeDiffTabs('ide-client')
  expect(calls).toEqual([
    ['closeAllDiffTabs', {}, 'ide-client'],
  ])
})
