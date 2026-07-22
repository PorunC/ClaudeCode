import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  listPluginMarkdownNames,
  listPluginSkillNames,
  readRawMarketplacePluginEntry,
} from './pluginComponentCatalog.js'

test('plugin component catalog lists markdown files and skill markers', async () => {
  const root = await mkdtemp(join(tmpdir(), 'plugin-components-'))
  try {
    await mkdir(join(root, 'commands'))
    await mkdir(join(root, 'skills', 'alpha'), { recursive: true })
    await mkdir(join(root, 'skills', 'empty'))
    await writeFile(join(root, 'commands', 'one.md'), '')
    await writeFile(join(root, 'commands', 'README.txt'), '')
    await writeFile(join(root, 'skills', 'alpha', 'SKILL.md'), '')

    expect(await listPluginMarkdownNames(join(root, 'commands'))).toEqual([
      'one',
    ])
    expect(await listPluginSkillNames(join(root, 'skills'))).toEqual(['alpha'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('plugin component catalog reads legacy marketplace entries and degrades on missing paths', async () => {
  const root = await mkdtemp(join(tmpdir(), 'plugin-marketplace-'))
  try {
    const pluginPath = join(root, 'plugin')
    await mkdir(join(root, '.claude-plugin'), { recursive: true })
    await writeFile(
      join(root, '.claude-plugin', 'marketplace.json'),
      JSON.stringify({
        plugins: [{ name: 'demo', mcpServers: ['server.mcpb'] }],
      }),
    )

    await expect(
      readRawMarketplacePluginEntry(pluginPath, 'demo'),
    ).resolves.toEqual({ name: 'demo', mcpServers: ['server.mcpb'] })
    await expect(
      readRawMarketplacePluginEntry(join(root, 'other', 'missing'), 'demo'),
    ).resolves.toBeNull()
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
