import { expect, test } from 'bun:test'
import { StopTaskError } from '../application/tasks/stopTask.js'
import { stopTask } from './taskStopping.js'

test('task stopping facade preserves composition and error identities', async () => {
  const legacy = await import('../tasks/stopTask.js')

  expect(legacy.stopTask).toBe(stopTask)
  expect(legacy.StopTaskError).toBe(StopTaskError)
})
