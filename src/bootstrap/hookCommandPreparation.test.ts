import { expect, test } from 'bun:test'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import { prepareHookCommandExecution } from './hookCommandPreparation.js'

test('composed hook command preparation resolves production runtime values', async () => {
  await expect(
    prepareHookCommandExecution({
      command: 'Write-Output ok',
      shell: 'powershell',
      hookEvent: 'Stop',
    }),
  ).resolves.toMatchObject({
    shellType: 'powershell',
    command: 'Write-Output ok',
    env: expect.objectContaining({
      CLAUDE_PROJECT_DIR: expect.any(String),
    }),
    cwd: expect.any(String),
    timeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  })
})

test('hook command preparation composition preserves layer boundaries', async () => {
  expect(prepareHookCommandExecution.length).toBe(1)

  const [
    applicationSource,
    bootstrapSource,
    compositionSource,
    helperCommandsSource,
    hooksSource,
  ] = await Promise.all([
      Bun.file(
        new URL(
          '../application/hooks/prepareHookCommandExecution.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./hookCommandPreparation.ts', import.meta.url)).text(),
      Bun.file(new URL('./executeCommandHook.ts', import.meta.url)).text(),
      Bun.file(new URL('./hookHelperCommands.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('child_process')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain(
    '/application/hooks/prepareHookCommandExecution.js',
  )
  expect(bootstrapSource).toContain('CLAUDE_CODE_SHELL_PREFIX')
  expect(bootstrapSource).toContain('/utils/plugins/pluginOptionsStorage.js')
  expect(compositionSource).toContain(
    "from './hookCommandPreparation.js'",
  )
  expect(helperCommandsSource).toContain("from './executeCommandHook.js'")
  expect(hooksSource).toContain("from '../bootstrap/hookHelperCommands.js'")
  expect(hooksSource).not.toContain(
    "from '../bootstrap/executeCommandHook.js'",
  )
  expect(hooksSource).not.toContain(
    "from '../bootstrap/hookCommandPreparation.js'",
  )
  expect(hooksSource).not.toContain('windowsPathToPosixPath')
  expect(hooksSource).not.toContain('substituteUserConfigVariables')
  expect(hooksSource).not.toContain('getPluginDataDir')
  expect(hooksSource).not.toContain('process.env.CLAUDE_CODE_SHELL_PREFIX')
  expect(compositionSource.match(/prepareHookCommandExecution/g)).toHaveLength(
    2,
  )
})
