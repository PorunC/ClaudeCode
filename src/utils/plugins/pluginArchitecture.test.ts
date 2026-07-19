import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

function staticLocalImports(fileName: string): string[] {
  const source = readFileSync(new URL(fileName, import.meta.url), 'utf8')
  return new Bun.Transpiler({ loader: 'ts' })
    .scanImports(source)
    .filter(imported => imported.kind === 'import-statement')
    .map(imported => imported.path)
}

test('plugin state and policy cores do not import their orchestrators', () => {
  expect(staticLocalImports('installedPluginState.ts')).not.toContain(
    './marketplaceManager.js',
  )
  expect(staticLocalImports('installedPluginState.ts')).not.toContain(
    './pluginLoader.js',
  )
  expect(staticLocalImports('marketplacePolicy.ts')).not.toContain(
    './marketplaceManager.js',
  )
  expect(staticLocalImports('pluginPathValidation.ts')).not.toContain(
    './pluginInstallationHelpers.js',
  )
})

test('plugin compatibility facades preserve owner identities', async () => {
  const installedFacade = await import('./installedPluginsManager.js')
  const installedState = await import('./installedPluginState.js')
  const marketplaceFacade = await import('./marketplaceHelpers.js')
  const marketplacePolicy = await import('./marketplacePolicy.js')

  expect(installedFacade.getInMemoryInstalledPlugins).toBe(
    installedState.getInMemoryInstalledPlugins,
  )
  expect(installedFacade.removeAllPluginsForMarketplace).toBe(
    installedState.removeAllPluginsForMarketplace,
  )
  expect(marketplaceFacade.isSourceAllowedByPolicy).toBe(
    marketplacePolicy.isSourceAllowedByPolicy,
  )
  expect(marketplaceFacade.formatSourceForDisplay).toBe(
    marketplacePolicy.formatSourceForDisplay,
  )
})

test('marketplace policy keeps source identity and display behavior', async () => {
  const { extractHostFromSource, formatSourceForDisplay } = await import(
    './marketplacePolicy.js'
  )

  expect(extractHostFromSource({ source: 'github', repo: 'owner/repo' })).toBe(
    'github.com',
  )
  expect(
    extractHostFromSource({
      source: 'git',
      url: 'git@example.com:owner/repo.git',
    }),
  ).toBe('example.com')
  expect(
    formatSourceForDisplay({
      source: 'github',
      repo: 'owner/repo',
      ref: 'main',
    }),
  ).toBe('github:owner/repo@main')
})
