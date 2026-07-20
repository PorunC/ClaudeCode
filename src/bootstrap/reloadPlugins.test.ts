import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

const bootstrapPath = new URL('./reloadPlugins.ts', import.meta.url)
const commandFacadePath = new URL(
  '../commands/reload-plugins/reload-plugins.ts',
  import.meta.url,
)
const presentationPath = new URL(
  '../presentation/commands/reloadPlugins.ts',
  import.meta.url,
)
const printPath = new URL('../cli/print.ts', import.meta.url)

test('reload plugins composition centralizes live gates and concrete adapters', () => {
  const bootstrap = readFileSync(bootstrapPath, 'utf8')
  const commandFacade = readFileSync(commandFacadePath, 'utf8')
  const presentation = readFileSync(presentationPath, 'utf8')
  const print = readFileSync(printPath, 'utf8')

  expect(bootstrap).toContain("feature('DOWNLOAD_USER_SETTINGS')")
  expect(bootstrap).toContain('process.env.CLAUDE_CODE_REMOTE')
  expect(bootstrap).toContain('getIsRemoteMode()')
  expect(bootstrap).toContain('redownloadUserSettings')
  expect(bootstrap).toContain("notifyChange('userSettings')")
  expect(bootstrap).toContain('refreshActivePlugins')

  expect(commandFacade).toContain('/bootstrap/reloadPlugins.js')
  expect(commandFacade).toContain('/presentation/commands/reloadPlugins.js')
  expect(commandFacade).not.toContain("from 'bun:bundle'")
  expect(commandFacade).not.toContain('process.env')
  expect(commandFacade).not.toContain('redownloadUserSettings')
  expect(commandFacade).not.toContain('refreshActivePlugins')

  expect(presentation).not.toContain("from 'bun:bundle'")
  expect(presentation).not.toContain('process.env')
  expect(presentation).not.toContain('redownloadUserSettings')
  expect(presentation).not.toContain('refreshActivePlugins')

  expect(print).toContain('reloadPluginsUseCase(setAppState)')
  expect(print).not.toContain('redownloadUserSettings')
})
