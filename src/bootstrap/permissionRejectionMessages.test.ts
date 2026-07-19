import { feature } from 'bun:bundle'
import { expect, test } from 'bun:test'
import { buildYoloRejectionMessage as formatYoloRejectionMessage } from '../domain/permissions/rejectionMessages.js'
import { buildYoloRejectionMessage } from './permissionRejectionMessages.js'

test('permission rejection composition preserves classifier feature semantics', () => {
  expect(buildYoloRejectionMessage('unsafe command')).toBe(
    formatYoloRejectionMessage(
      'unsafe command',
      feature('BASH_CLASSIFIER') ? true : false,
    ),
  )
})

test('permission rejection composition preserves legacy facade identities', async () => {
  const legacy = await import('../utils/messages.js')

  expect(legacy.buildYoloRejectionMessage).toBe(buildYoloRejectionMessage)
})
