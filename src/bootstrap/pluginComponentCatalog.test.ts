import { expect, test } from 'bun:test'
import { readFile } from 'fs/promises'
import { pluginComponentRuntime } from './pluginComponentCatalog.js'

test('plugin component discovery is composed outside ManagePlugins', async () => {
  const source = await readFile(
    new URL('../commands/plugin/ManagePlugins.tsx', import.meta.url),
    'utf8',
  )

  expect(typeof pluginComponentRuntime.listPluginMarkdownNames).toBe('function')
  expect(typeof pluginComponentRuntime.readRawMarketplacePluginEntry).toBe(
    'function',
  )
  expect(source).not.toContain("from 'fs'")
  expect(source).not.toContain("from 'fs/promises'")
  expect(source).toContain('pluginComponentRuntime')
})
