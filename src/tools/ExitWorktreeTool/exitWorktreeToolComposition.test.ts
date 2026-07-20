import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { ExitWorktreeTool as BootstrapExitWorktreeTool } from '../../bootstrap/exitWorktreeTool.js'
import { getAllBaseTools } from '../../tools.js'
import { EnterWorktreeTool } from '../EnterWorktreeTool/EnterWorktreeTool.js'
import { ExitWorktreeTool as FacadeExitWorktreeTool } from './ExitWorktreeTool.js'

test('facade and registry expose the Bootstrap-owned singleton in gate order', () => {
  expect(FacadeExitWorktreeTool).toBe(BootstrapExitWorktreeTool)

  const tools = getAllBaseTools()
  const enterIndex = tools.indexOf(EnterWorktreeTool)
  expect(enterIndex).toBeGreaterThanOrEqual(0)
  expect(tools[enterIndex + 1]).toBe(BootstrapExitWorktreeTool)

  const registrySource = readFileSync(
    new URL('../../tools.ts', import.meta.url),
    'utf8',
  )
  expect(registrySource).toContain("'./bootstrap/exitWorktreeTool.js'")
  expect(registrySource).toContain(
    '...(isWorktreeModeEnabled() ? [EnterWorktreeTool, ExitWorktreeTool] : []),',
  )
})

test('ExitWorktree modules preserve their layer boundaries', () => {
  const presentationSource = readFileSync(
    new URL(
      '../../presentation/worktree/ExitWorktreeTool.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const infrastructureSource = readFileSync(
    new URL(
      '../../infrastructure/worktree/midSessionWorktreeExitAdapters.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const uiSource = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
  const facadeSource = readFileSync(
    new URL('./ExitWorktreeTool.ts', import.meta.url),
    'utf8',
  )

  expect(presentationSource).toContain(
    '../../application/worktree/exitMidSessionWorktree.js',
  )
  expect(presentationSource).not.toContain('../../infrastructure/')
  expect(presentationSource).not.toContain('../../bootstrap/')
  expect(presentationSource).not.toContain('execFileNoThrow')
  expect(presentationSource).not.toContain('cleanupWorktree')
  expect(presentationSource).not.toContain('logEvent')
  expect(infrastructureSource).not.toContain('../../bootstrap/')
  expect(uiSource).toContain(
    '../../presentation/worktree/exitWorktreeToolOutput.js',
  )
  expect(uiSource).not.toContain("'./ExitWorktreeTool.js'")
  expect(facadeSource).toBe(
    "export { ExitWorktreeTool } from '../../bootstrap/exitWorktreeTool.js'\n" +
      "export type { Output } from '../../presentation/worktree/exitWorktreeToolOutput.js'\n",
  )
})
