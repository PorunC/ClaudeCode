import { expect, test } from 'bun:test'
import { settingsSourceReaders } from './settingsSourceReaders.js'

test('adapts legacy Settings source readers behind Infrastructure', async () => {
  expect(Object.keys(settingsSourceReaders)).toEqual([
    'getEnabledSettingSources',
    'getSettingsForSource',
    'getPolicySettingsOrigin',
    'getManagedFileSettingsPresence',
  ])

  const source = await Bun.file(
    new URL('./settingsSourceReaders.ts', import.meta.url),
  ).text()

  expect(source).toContain('/utils/settings/constants.js')
  expect(source).toContain('/utils/settings/settings.js')
  expect(source).not.toContain('/presentation/')
  expect(source).not.toContain('/components/')
  expect(source).not.toContain('/bootstrap/')
})
