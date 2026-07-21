import { expect, test } from 'bun:test'
import { loadSettingsIDEStatus } from './settingsIdeStatus.js'

test('binds Settings IDE status loading at Bootstrap', async () => {
  expect(loadSettingsIDEStatus.length).toBe(2)

  const [applicationSource, bootstrapSource] = await Promise.all([
    Bun.file(
      new URL('../application/status/loadIdeStatus.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('./settingsIdeStatus.ts', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain('createLoadIDEStatusUseCase')
  expect(bootstrapSource).toContain("from './ideMcpConnection.js'")
  expect(bootstrapSource).toContain('getIdeClientName')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/presentation/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.')
})
