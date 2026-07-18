import { expect, test } from 'bun:test'
import type { UserMessage } from '../../types/message.js'
import { createPlanImplementationMessage } from './planImplementationMessage.js'

test('plan implementation message preserves the user envelope and plan content', () => {
  const inputs: unknown[] = []
  const envelope = {
    type: 'user',
    message: { role: 'user', content: 'implementation prompt' },
    uuid: 'message-1',
  } as UserMessage

  const result = createPlanImplementationMessage(
    'implementation prompt',
    'source plan',
    {
      createMessage: input => {
        inputs.push(input)
        return envelope
      },
    },
  )

  expect(inputs).toEqual([{ content: 'implementation prompt' }])
  expect(result).toEqual({ ...envelope, planContent: 'source plan' })
})
