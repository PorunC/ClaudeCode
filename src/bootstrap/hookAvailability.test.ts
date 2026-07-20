import { expect, test } from 'bun:test'
import type { AppState } from '../state/AppStateStore.js'
import { hasHookForEvent } from './hookAvailability.js'

test('Hook availability gate preserves source precedence and facade boundaries', async () => {
  expect(hasHookForEvent.length).toBe(3)

  const sessionState = {
    sessionHooks: new Map([
      [
        'session-1',
        {
          hooks: {
            StopFailure: [],
          },
        },
      ],
    ]),
  } as unknown as AppState

  expect(hasHookForEvent('StopFailure', sessionState, 'session-1')).toBe(true)
  expect(hasHookForEvent('StopFailure', sessionState, 'missing')).toBe(false)

  const [bootstrapSource, compositionSource] = await Promise.all([
    Bun.file(new URL('./hookAvailability.ts', import.meta.url)).text(),
    Bun.file(new URL('./stopHooks.ts', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain(
    '/utils/hooks/hooksConfigSnapshot.js',
  )
  expect(bootstrapSource).toContain("from './state.js'")
  expect(bootstrapSource).not.toContain('/application/')
  expect(bootstrapSource).not.toContain('/infrastructure/')
  expect(bootstrapSource).not.toContain('process.')
  expect(bootstrapSource).not.toContain('Bun.')
  expect(compositionSource).toContain("from './hookAvailability.js'")
  expect(compositionSource).not.toContain('function hasHookForEvent(')
  expect(compositionSource).not.toContain(
    'getHooksConfigFromSnapshot()?.[hookEvent]',
  )
})
