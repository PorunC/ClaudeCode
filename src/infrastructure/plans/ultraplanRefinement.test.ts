import { expect, test } from 'bun:test'
import type { AppState } from '../../state/AppStateStore.js'
import { createUltraplanRefinementInfrastructure } from './ultraplanRefinement.js'

test('ultraplan refinement infrastructure maps launch, queue, and errors', async () => {
  const events: unknown[] = []
  const controller = new AbortController()
  const getAppState = () => ({}) as AppState
  const setAppState = (_update: (previous: AppState) => AppState) => {}
  const failure = new Error('failed')
  const infrastructure = createUltraplanRefinementInfrastructure({
    launch: options => {
      events.push(options)
      return Promise.resolve('launch message')
    },
    enqueue: command => events.push(command),
    reportError: error => events.push(error),
    createAbortController: () => controller,
  })

  await expect(
    infrastructure.launch({ plan: 'plan', getAppState, setAppState }),
  ).resolves.toBe('launch message')
  infrastructure.publish('launch message')
  infrastructure.report(failure)

  expect(events).toEqual([
    {
      blurb: '',
      seedPlan: 'plan',
      getAppState,
      setAppState,
      signal: controller.signal,
    },
    {
      value: 'launch message',
      mode: 'task-notification',
    },
    failure,
  ])
})
