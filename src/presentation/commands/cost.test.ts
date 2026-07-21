import { expect, test } from 'bun:test'
import { createCostCommandCall } from './cost.js'

test('cost command presentation returns the use case output as text', async () => {
  const events: string[] = []
  const call = createCostCommandCall(() => {
    events.push('summary')
    return 'formatted summary'
  })

  await expect(call('ignored', {} as never)).resolves.toEqual({
    type: 'text',
    value: 'formatted summary',
  })
  expect(events).toEqual(['summary'])
})
