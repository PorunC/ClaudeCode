import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { formatSkillLoadingMetadata } from '../../domain/conversation/localCommand.js'
import { filterIncompleteToolCalls } from '../../domain/conversation/toolResultPairing.js'
import { runAgentWithHooks } from './runAgentCore.js'

test('runAgent preserves the historical incomplete-tool filter export', async () => {
  const legacy = await import('./runAgent.js')

  expect(legacy.filterIncompleteToolCalls).toBe(filterIncompleteToolCalls)
  expect(legacy.runAgent.length).toBe(1)
  expect(runAgentWithHooks.length).toBe(2)
})

test('runAgent injects collaboration Hooks outside its core workflow', () => {
  const facadeSource = readFileSync(
    new URL('./runAgent.ts', import.meta.url),
    'utf8',
  )
  const coreSource = readFileSync(
    new URL('./runAgentCore.ts', import.meta.url),
    'utf8',
  )

  expect(facadeSource).toContain('/bootstrap/collaborationHookRuntime.js')
  expect(facadeSource).toContain(
    'runAgentWithHooks(params, collaborationLifecycleHookRuntime)',
  )
  expect(coreSource).toContain('hookRuntime.executeSubagentStart({')
  expect(coreSource).not.toContain("from '../../utils/hooks.js'")
})

test('runAgent reads skill loading metadata from its Domain owner', async () => {
  const legacy = await import(
    '../../utils/processUserInput/processSlashCommand.js'
  )
  const coreSource = readFileSync(
    new URL('./runAgentCore.ts', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(coreSource)

  expect(legacy.formatSkillLoadingMetadata).toBe(formatSkillLoadingMetadata)
  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === '../../domain/conversation/localCommand.js',
    ),
  ).toBe(true)
  expect(
    imports.some(
      imported =>
        imported.path ===
        '../../utils/processUserInput/processSlashCommand.js',
    ),
  ).toBe(false)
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
