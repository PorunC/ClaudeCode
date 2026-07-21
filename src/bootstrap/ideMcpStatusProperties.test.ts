import { expect, test } from 'bun:test'
import stripAnsi from 'strip-ansi'
import {
  buildIDEProperties as legacyBuildIDEProperties,
  buildMcpProperties as legacyBuildMcpProperties,
} from '../utils/status.js'
import {
  buildIDEProperties,
  buildMcpProperties,
} from './ideMcpStatusProperties.js'

test('preserves legacy IDE and MCP status property facades', async () => {
  expect(legacyBuildIDEProperties).toBe(buildIDEProperties)
  expect(legacyBuildMcpProperties).toBe(buildMcpProperties)

  expect(
    buildIDEProperties(
      [] as never[],
      {
        installed: true,
        error: null,
        installedVersion: '1.0.0',
        ideType: 'vscode',
      },
      'dark',
    ),
  ).toEqual([
    { label: 'IDE', value: 'Installed VS Code extension' },
  ])
  expect(
    stripAnsi(
      String(
        buildMcpProperties(
          [{ name: 'one', type: 'connected' }] as never[],
          'dark',
        )[0]?.value,
      ),
    ),
  ).toBe('1 connected · /mcp')

  const [bootstrapSource, utilitySource] = await Promise.all([
    Bun.file(new URL('./ideMcpStatusProperties.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/status.tsx', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain('loadSettingsIDEStatus')
  expect(bootstrapSource).toContain('formatIDEStatusProperties')
  expect(bootstrapSource).toContain('formatMCPStatusProperties')
  expect(utilitySource).toContain(
    "from '../bootstrap/ideMcpStatusProperties.js'",
  )
  expect(utilitySource).not.toContain('getIdeClientName')
  expect(utilitySource).not.toContain('MCPServerConnection')
})
