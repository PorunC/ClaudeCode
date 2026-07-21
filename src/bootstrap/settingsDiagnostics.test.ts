import { expect, test } from 'bun:test'
import { buildDiagnostics } from '../components/Settings/Status.js'
import { loadSettingsDiagnostics } from './settingsDiagnostics.js'

test('composes Settings diagnostics while preserving the legacy export', async () => {
  expect(buildDiagnostics).toBe(loadSettingsDiagnostics)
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
  expect(bootstrapSource).toContain('buildInstallationDiagnostics')
  expect(bootstrapSource).toContain(
    'buildInstallationHealthDiagnostics',
  )
  expect(bootstrapSource).toContain('buildMemoryDiagnostics')
  expect(statusSource).toContain(
    'loadSettingsDiagnostics as buildDiagnostics',
  )
  expect(applicationSource).not.toContain('/utils/status.js')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')
})
