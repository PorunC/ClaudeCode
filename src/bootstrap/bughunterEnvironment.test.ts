import { expect, test } from 'bun:test'
import { createBugHunterEnvironment } from './bughunterEnvironment.js'

test('BugHunter environment composition preserves optional bundle content', () => {
  let bundle: string | undefined = 'bundle-base64'
  const environment = createBugHunterEnvironment({
    getDevBundleB64: () => bundle,
  })

  expect(environment.getDevBundleB64()).toBe('bundle-base64')
  bundle = undefined
  expect(environment.getDevBundleB64()).toBeUndefined()
})

test('BugHunter environment composition reads the current bundle value', () => {
  let bundle: string | undefined = 'first-bundle'
  const environment = createBugHunterEnvironment({
    getDevBundleB64: () => bundle,
  })

  expect(environment.getDevBundleB64()).toBe('first-bundle')
  bundle = 'rotated-bundle'
  expect(environment.getDevBundleB64()).toBe('rotated-bundle')
})

test('review command delegates BugHunter bundle access to Bootstrap', async () => {
  const source = await Bun.file(
    new URL('../commands/review/reviewRemote.ts', import.meta.url),
  ).text()
  expect(source).not.toContain('process.env.BUGHUNTER_DEV_BUNDLE_B64')
  expect(source).toContain('bughunterEnvironment')
})
