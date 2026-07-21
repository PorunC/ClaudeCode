import { describe, expect, test } from 'bun:test'
import {
  createSettingsDiagnosticsReaders,
  type SettingsDiagnosticsReaderDependencies,
} from './settingsDiagnostics.js'

type TestMemoryFile = {
  path: string
  content: string
}

function createDependencies(
  overrides: Partial<
    SettingsDiagnosticsReaderDependencies<TestMemoryFile>
  > = {},
): SettingsDiagnosticsReaderDependencies<TestMemoryFile> {
  return {
    loadMemoryFiles: async () => [],
    selectLargeMemoryFiles: () => [],
    getDisplayPath: path => path,
    formatNumber: String,
    maxMemoryCharacterCount: 100,
    checkInstall: async () => [],
    getDoctorDiagnostic: async () => ({
      warnings: [],
      hasUpdatePermissions: null,
    }),
    getSettingsErrors: () => ({ errors: [] }),
    ...overrides,
  }
}

describe('Settings diagnostics infrastructure readers', () => {
  test('formats selected large memory files in source order', async () => {
    const files = [
      { path: '/workspace/CLAUDE.md', content: 'small' },
      { path: '/workspace/.claude/rules/large.md', content: 'x'.repeat(150) },
    ]
    let selectedFiles: TestMemoryFile[] | undefined
    const readers = createSettingsDiagnosticsReaders(
      createDependencies({
        loadMemoryFiles: async () => files,
        selectLargeMemoryFiles: input => {
          selectedFiles = input
          return [input[1]!]
        },
        getDisplayPath: path => `display:${path}`,
        formatNumber: value => `<${value}>`,
      }),
    )

    expect(await readers.loadMemoryDiagnostics()).toEqual([
      'Large display:/workspace/.claude/rules/large.md will impact performance (<150> chars > <100>)',
    ])
    expect(selectedFiles).toBe(files)
  })

  test('projects installation warnings without reordering or deduplication', async () => {
    const readers = createSettingsDiagnosticsReaders(
      createDependencies({
        checkInstall: async () => [
          { message: 'first warning' },
          { message: 'first warning' },
          { message: 'last warning' },
        ],
      }),
    )

    expect(await readers.loadInstallationDiagnostics()).toEqual([
      'first warning',
      'first warning',
      'last warning',
    ])
  })

  test('formats health diagnostics after doctor and settings reads', async () => {
    const events: string[] = []
    const readers = createSettingsDiagnosticsReaders(
      createDependencies({
        getDoctorDiagnostic: async () => {
          events.push('doctor')
          return {
            warnings: [
              { issue: 'doctor warning one' },
              { issue: 'doctor warning two' },
            ],
            hasUpdatePermissions: false,
          }
        },
        getSettingsErrors: () => {
          events.push('settings')
          return {
            errors: [
              { file: '/settings/a.json' },
              { file: '/settings/a.json' },
              { file: '/settings/b.json' },
            ],
          }
        },
      }),
    )

    expect(await readers.loadInstallationHealthDiagnostics()).toEqual([
      'Found invalid settings files: /settings/a.json, /settings/b.json. They will be ignored.',
      'doctor warning one',
      'doctor warning two',
      'No write permissions for auto-updates (requires sudo)',
    ])
    expect(events).toEqual(['doctor', 'settings'])
  })
})
