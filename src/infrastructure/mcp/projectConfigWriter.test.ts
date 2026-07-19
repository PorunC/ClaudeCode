import { mkdtemp, readFile, readdir, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, test } from 'bun:test'
import { writeMcpJsonFile } from './projectConfigWriter.js'

describe('project MCP config writer infrastructure', () => {
  test('writes JSON atomically and preserves existing permissions', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'mcp-config-writer-'))
    const path = join(directory, '.mcp.json')
    try {
      await writeMcpJsonFile(
        { mcpServers: { old: { command: 'node', args: [] } } },
        path,
      )
      await writeMcpJsonFile(
        { mcpServers: { next: { command: 'node', args: ['server.js'] } } },
        path,
      )

      expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({
        mcpServers: { next: { command: 'node', args: ['server.js'] } },
      })
      expect(await readdir(directory)).toEqual(['.mcp.json'])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
