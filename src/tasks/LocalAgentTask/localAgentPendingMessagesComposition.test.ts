import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { drainPendingMessages } from '../../application/tasks/localAgentPendingMessages.js'

test('LocalAgentTask preserves the pending-message compatibility export', async () => {
  const legacy = await import('./LocalAgentTask.js')

  expect(legacy.drainPendingMessages).toBe(drainPendingMessages)
})

test('attachments depend on the pending-message application owner', () => {
  const source = readFileSync(
    new URL('../../utils/attachments.ts', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path ===
          '../tasks/LocalAgentTask/LocalAgentTask.js',
    ),
  ).toBe(false)
  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path ===
          '../application/tasks/localAgentPendingMessages.js',
    ),
  ).toBe(true)
})
