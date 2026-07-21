import { expect, test } from 'bun:test'
import {
  clearSessionMetadata,
  getCurrentSessionTitle,
  restoreSessionMetadata,
} from './sessionStorage.js'

test('session metadata state facades preserve their signatures', () => {
  expect(restoreSessionMetadata.length).toBe(1)
  expect(clearSessionMetadata.length).toBe(0)
  expect(getCurrentSessionTitle.length).toBe(1)
})

test('active session title readers depend on Application state', async () => {
  const [
    statusLineSource,
    settingsStatusSource,
    settingsPrimaryStatusSource,
    replSource,
    bridgeSource,
    initSource,
    storageSource,
  ] =
    await Promise.all([
      Bun.file(new URL('../components/StatusLine.tsx', import.meta.url)).text(),
      Bun.file(
        new URL('../components/Settings/StatusPanel.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../bootstrap/settingsPrimaryStatus.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('../screens/REPL.tsx', import.meta.url)).text(),
      Bun.file(new URL('../bridge/initReplBridge.ts', import.meta.url)).text(),
      Bun.file(new URL('../entrypoints/init.ts', import.meta.url)).text(),
      Bun.file(new URL('./sessionStorage.ts', import.meta.url)).text(),
    ])

  for (const source of [statusLineSource, bridgeSource]) {
    expect(source).not.toContain('sessionStorage.js')
    expect(source).toContain('/application/session/sessionMetadataStore.js')
  }
  expect(settingsStatusSource).not.toContain('sessionStorage.js')
  expect(settingsStatusSource).not.toContain(
    '/application/session/sessionMetadataStore.js',
  )
  expect(settingsPrimaryStatusSource).toContain(
    '/application/session/sessionMetadataStore.js',
  )
  expect(settingsPrimaryStatusSource).toContain(
    'getSessionTitle: getActiveSessionTitle',
  )
  expect(replSource).not.toContain('getCurrentSessionTitle')
  expect(replSource).toContain('/application/session/sessionMetadataStore.js')
  expect(initSource.match(/getCurrentSessionTitle/g)).toHaveLength(1)
  expect(initSource).toContain(
    'getCurrentSessionTitle: getActiveSessionTitle',
  )
  expect(storageSource).toContain('new Project(sessionMetadataStore)')
  expect(storageSource).not.toContain('private currentSessionMetadata')
})
