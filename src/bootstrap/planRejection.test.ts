import { expect, test } from 'bun:test'
import { rejectPlan } from './planRejection.js'

test('plan rejection composition preserves the pending-feedback fast path', async () => {
  await expect(
    rejectPlan({
      plan: 'Implement auth',
      feedback: '   ',
      planStructureVariant: undefined,
      images: [],
      onDone: () => {
        throw new Error('pending feedback must not close')
      },
      onReject: () => {
        throw new Error('pending feedback must not reject')
      },
      rejectToolUse: () => {
        throw new Error('pending feedback must not resolve tool use')
      },
    }),
  ).resolves.toBe(false)
})
