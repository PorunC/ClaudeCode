import { expect, test } from 'bun:test'
import { createEffortEnvironment } from './effortEnvironment.js'

test('effort environment preserves supported levels and auto semantics', () => {
  let value: string | undefined = 'low'
  const environment = createEffortEnvironment({
    getEffortLevel: () => value,
  })

  for (const level of ['low', 'medium', 'high', 'max'] as const) {
    value = level
    expect(environment.getEffortEnvOverride()).toBe(level)
  }

  value = 'HIGH'
  expect(environment.getEffortEnvOverride()).toBe('high')
  expect(environment.getRawEffortLevel()).toBe('HIGH')

  value = 'auto'
  expect(environment.getEffortEnvOverride()).toBeNull()
  value = 'unset'
  expect(environment.getEffortEnvOverride()).toBeNull()
})

test('effort environment preserves invalid and missing values', () => {
  let value: string | undefined = 'not-a-level'
  const environment = createEffortEnvironment({
    getEffortLevel: () => value,
  })

  expect(environment.getEffortEnvOverride()).toBeUndefined()
  value = undefined
  expect(environment.getEffortEnvOverride()).toBeUndefined()
  expect(environment.getRawEffortLevel()).toBeUndefined()
})

test('effort command delegates environment access to Bootstrap', async () => {
  const source = await Bun.file(
    new URL('../commands/effort/effort.tsx', import.meta.url),
  ).text()
  expect(source).not.toContain('process.env.CLAUDE_CODE_EFFORT_LEVEL')
  expect(source).toContain('effortEnvironment')
})
