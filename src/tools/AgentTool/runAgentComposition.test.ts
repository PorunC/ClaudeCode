import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { filterIncompleteToolCalls } from '../../domain/conversation/toolResultPairing.js'

test('runAgent preserves the historical incomplete-tool filter export', async () => {
  const legacy = await import('./runAgent.js')

  expect(legacy.filterIncompleteToolCalls).toBe(filterIncompleteToolCalls)
})

test('agent summary depends on the Domain pairing owner', () => {
  const source = readFileSync(
    new URL('../../services/AgentSummary/agentSummary.ts', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === '../../tools/AgentTool/runAgent.js',
    ),
  ).toBe(false)
  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === '../../domain/conversation/toolResultPairing.js',
    ),
  ).toBe(true)
})
