import { expect, test } from 'bun:test'
import { getModelDisplayLabel as legacyGetModelDisplayLabel } from '../utils/status.js'
import { getModelDisplayLabel } from './modelDisplayLabel.js'

test('preserves the legacy model display facade', async () => {
  expect(legacyGetModelDisplayLabel).toBe(getModelDisplayLabel)

  const [bootstrapSource, utilitySource, statusPanelSource] =
    await Promise.all([
      Bun.file(new URL('./modelDisplayLabel.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/status.tsx', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../components/Settings/StatusPanel.tsx',
          import.meta.url,
        ),
      ).text(),
    ])

  expect(bootstrapSource).toContain('loadSettingsModelDisplay')
  expect(bootstrapSource).toContain('formatModelDisplayLabel')
  expect(utilitySource).toContain(
    "from '../bootstrap/modelDisplayLabel.js'",
  )
  expect(utilitySource).toContain(
    "from '../presentation/status/statusTypes.js'",
  )
  expect(utilitySource).not.toContain("from 'chalk'")
  expect(utilitySource).not.toContain('/utils/auth.js')
  expect(utilitySource).not.toContain('/utils/model/model.js')
  expect(statusPanelSource).not.toContain('/utils/status.js')
})
