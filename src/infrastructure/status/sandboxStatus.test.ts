import { expect, test } from 'bun:test'
import { isSandboxingEnabled } from './sandboxStatus.js'

test('adapts the legacy sandbox manager behind Infrastructure', async () => {
  expect(isSandboxingEnabled.length).toBe(0)

  const source = await Bun.file(
    new URL('./sandboxStatus.ts', import.meta.url),
  ).text()

  expect(source).toContain('/utils/sandbox/sandbox-adapter.js')
  expect(source).toContain('SandboxManager.isSandboxingEnabled()')
  expect(source).not.toContain('/presentation/')
  expect(source).not.toContain('/components/')
})
