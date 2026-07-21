import { expect, test } from 'bun:test'
import { buildDiagnostics } from '../components/Settings/Status.js'
import {
  loadInstallationDiagnostics,
  loadInstallationHealthDiagnostics,
  loadMemoryDiagnostics,
} from '../infrastructure/diagnostics/settingsDiagnostics.js'
import {
  buildInstallationDiagnostics,
  buildInstallationHealthDiagnostics,
  buildMemoryDiagnostics,
} from '../utils/status.js'
import { loadSettingsDiagnostics } from './settingsDiagnostics.js'

test('composes Settings diagnostics while preserving the legacy export', async () => {
  expect(buildDiagnostics).toBe(loadSettingsDiagnostics)
  expect(buildInstallationDiagnostics).toBe(loadInstallationDiagnostics)
  expect(buildInstallationHealthDiagnostics).toBe(
    loadInstallationHealthDiagnostics,
  )
  expect(buildMemoryDiagnostics).toBe(loadMemoryDiagnostics)
  expect(loadSettingsDiagnostics.length).toBe(0)

  const [applicationSource, bootstrapSource, statusSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/diagnostics/loadSettingsDiagnostics.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./settingsDiagnostics.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../components/Settings/Status.tsx', import.meta.url),
      ).text(),
    ])

  expect(bootstrapSource).toContain('createLoadSettingsDiagnosticsUseCase')
  expect(bootstrapSource).toContain(
    '/infrastructure/diagnostics/settingsDiagnostics.js',
  )
  expect(bootstrapSource).toContain('loadInstallationDiagnostics')
  expect(bootstrapSource).toContain(
    'loadInstallationHealthDiagnostics',
  )
  expect(bootstrapSource).toContain('loadMemoryDiagnostics')
  expect(bootstrapSource).not.toContain('/utils/status.js')
  expect(statusSource).toContain(
    'loadSettingsDiagnostics as buildDiagnostics',
  )
  expect(applicationSource).not.toContain('/utils/status.js')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')
})
