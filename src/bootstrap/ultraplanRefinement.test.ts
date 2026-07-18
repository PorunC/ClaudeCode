import { expect, test } from 'bun:test'
import type { AppState } from '../state/AppStateStore.js'
import { createUltraplanRefinement } from './ultraplanRefinement.js'

test('ultraplan composition binds runtime state only to launch', async () => {
  const events: string[] = []
  const getAppState = () => ({}) as AppState
  const setAppState = (_update: (previous: AppState) => AppState) => {}
  let published!: () => void
  const publication = new Promise<void>(resolve => {
    published = resolve
  })
  const refine = createUltraplanRefinement({
    recordPlanExit: event => events.push(`record:${event.outcome}`),
    infrastructure: {
      launch: input => {
        expect(input).toEqual({ plan: 'plan', getAppState, setAppState })
        events.push('launch')
        return Promise.resolve('message')
      },
      publish: message => {
        events.push(`publish:${message}`)
        published()
      },
      report: error => events.push(`error:${String(error)}`),
    },
  })

  refine({
    plan: 'plan',
    planStructureVariant: undefined,
    getAppState,
    setAppState,
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: () => events.push('reject-tool'),
  })

  expect(events).toEqual([
    'record:ultraplan',
    'done',
    'reject-dialog',
    'reject-tool',
    'launch',
  ])
  await publication
  expect(events.at(-1)).toBe('publish:message')
})
