import { expect, test } from 'bun:test'
import {
  clearSessionMetadata,
  restoreSessionMetadata,
} from './sessionStorage.js'

test('session metadata state facades preserve their signatures', () => {
  expect(restoreSessionMetadata.length).toBe(1)
  expect(clearSessionMetadata.length).toBe(0)
})

test('session title presentation readers depend on Application state', async () => {
  const [statusLineSource, settingsStatusSource, storageSource] =
    await Promise.all([
      Bun.file(new URL('../components/StatusLine.tsx', import.meta.url)).text(),
      Bun.file(
        new URL('../components/Settings/Status.tsx', import.meta.url),
      ).text(),
      Bun.file(new URL('./sessionStorage.ts', import.meta.url)).text(),
    ])

  for (const source of [statusLineSource, settingsStatusSource]) {
    expect(source).not.toContain('/utils/sessionStorage.js')
    expect(source).toContain('/application/session/sessionMetadataStore.js')
  }
  expect(storageSource).toContain('new Project(sessionMetadataStore)')
  expect(storageSource).not.toContain('private currentSessionMetadata')
})
