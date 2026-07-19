import { expect, test } from 'bun:test'
import { resolve } from 'path'
import { validatePathWithinBase } from './pluginPathValidation.js'

test('plugin path validation accepts the base and its descendants', () => {
  const basePath = resolve('plugin-cache-base')

  expect(validatePathWithinBase(basePath, '.')).toBe(basePath)
  expect(validatePathWithinBase(basePath, 'nested/plugin')).toBe(
    resolve(basePath, 'nested/plugin'),
  )
})

test('plugin path validation rejects traversal and sibling-prefix paths', () => {
  const basePath = resolve('plugin-cache-base')

  expect(() => validatePathWithinBase(basePath, '../escape')).toThrow(
    'Path traversal detected',
  )
  expect(() =>
    validatePathWithinBase(basePath, '../plugin-cache-base-sibling'),
  ).toThrow('Path traversal detected')
})

test('plugin installation helper preserves the validation facade', async () => {
  const legacy = await import('./pluginInstallationHelpers.js')

  expect(legacy.validatePathWithinBase).toBe(validatePathWithinBase)
})
