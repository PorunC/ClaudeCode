import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { EnterWorktreeTool as BootstrapEnterWorktreeTool } from '../../bootstrap/enterWorktreeTool.js'
import { ExitWorktreeTool } from '../../bootstrap/exitWorktreeTool.js'
import { getAllBaseTools } from '../../tools.js'
import { EnterWorktreeTool as FacadeEnterWorktreeTool } from './EnterWorktreeTool.js'

test('facade and registry expose the Bootstrap-owned singleton in gate order', () => {
  expect(FacadeEnterWorktreeTool).toBe(BootstrapEnterWorktreeTool)

  const tools = getAllBaseTools()
  const enterIndex = tools.indexOf(BootstrapEnterWorktreeTool)
  expect(enterIndex).toBeGreaterThanOrEqual(0)
  expect(tools[enterIndex + 1]).toBe(ExitWorktreeTool)

  const registrySource = readFileSync(
    new URL('../../tools.ts', import.meta.url),
    'utf8',
  )
  expect(registrySource).toContain("'./bootstrap/enterWorktreeTool.js'")
  expect(registrySource).toContain(
    '...(isWorktreeModeEnabled() ? [EnterWorktreeTool, ExitWorktreeTool] : []),',
  )
})

test('EnterWorktree modules preserve their layer boundaries', () => {
  const presentationSource = readFileSync(
    new URL(
      '../../presentation/worktree/EnterWorktreeTool.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const infrastructureSource = readFileSync(
    new URL(
      '../../infrastructure/worktree/midSessionWorktreeEntryAdapters.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const uiSource = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
  const facadeSource = readFileSync(
    new URL('./EnterWorktreeTool.ts', import.meta.url),
    'utf8',
  )
  const bootstrapSource = readFileSync(
    new URL('../../bootstrap/enterWorktreeTool.ts', import.meta.url),
    'utf8',
  )

  expect(presentationSource).toContain(
    '../../application/worktree/enterMidSessionWorktree.js',
  )
  expect(presentationSource).toContain(
    '../../domain/worktree/worktreeSlug.js',
  )
  expect(presentationSource).not.toContain('../../infrastructure/')
  expect(presentationSource).not.toContain('../../bootstrap/')
  expect(presentationSource).not.toContain('process.chdir')
  expect(presentationSource).not.toContain('createWorktreeForSession')
  expect(presentationSource).not.toContain('logEvent')
  expect(bootstrapSource).toContain('composeWorktreeSessionCreation')
  expect(bootstrapSource).not.toContain('createWorktreeForSession')
  expect(infrastructureSource).not.toContain('../../bootstrap/')
  expect(infrastructureSource).not.toContain('../../presentation/')
  expect(uiSource).toContain(
    '../../presentation/worktree/enterWorktreeToolOutput.js',
  )
  expect(uiSource).not.toContain("'./EnterWorktreeTool.js'")
  expect(facadeSource).toBe(
    "export { EnterWorktreeTool } from '../../bootstrap/enterWorktreeTool.js'\n" +
      "export type { Output } from '../../presentation/worktree/enterWorktreeToolOutput.js'\n",
  )
})
