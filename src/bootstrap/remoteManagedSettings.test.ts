import { expect, test } from 'bun:test'

test('remote managed settings composition owns approval telemetry', async () => {
  const [bootstrapSource, presentationSource, infrastructureSource] =
    await Promise.all([
      Bun.file(new URL('./remoteManagedSettings.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../presentation/remoteManagedSettings/securityDialog.tsx',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL(
          '../infrastructure/remoteManagedSettings/securityTelemetry.ts',
          import.meta.url,
        ),
      ).text(),
    ])

  const presentationImports = new Bun.Transpiler({ loader: 'tsx' })
    .scanImports(presentationSource)
    .map(imported => imported.path)
  const bootstrapImports = new Bun.Transpiler({ loader: 'ts' })
    .scanImports(bootstrapSource)
    .map(imported => imported.path)
  const infrastructureImports = new Bun.Transpiler({ loader: 'ts' })
    .scanImports(infrastructureSource)
    .map(imported => imported.path)

  expect(presentationImports).not.toContain(
    '../../services/analytics/index.js',
  )
  expect(bootstrapImports).toContain(
    '../infrastructure/remoteManagedSettings/securityTelemetry.js',
  )
  expect(infrastructureImports).toContain(
    '../../services/analytics/index.js',
  )
  expect(bootstrapSource).toContain(
    'trackEvent: trackManagedSettingsSecurityEvent',
  )
})
