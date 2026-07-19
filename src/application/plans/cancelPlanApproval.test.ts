import { describe, expect, test } from 'bun:test'
import { cancelPlanApproval } from './cancelPlanApproval.js'

describe('plan approval cancellation application flow', () => {
  test('records exit before closing and rejecting the tool use', () => {
    const events: string[] = []

    cancelPlanApproval(
      {
        recordPlanExit: event =>
          events.push(
            `record:${event.planLengthChars}:${event.outcome}:${String(event.planStructureVariant)}`,
          ),
      },
      {
        planLengthChars: 12,
        planStructureVariant: 'trim',
        onDone: () => events.push('done'),
        onReject: () => events.push('reject-dialog'),
        rejectToolUse: () => events.push('reject-tool'),
      },
    )

    expect(events).toEqual([
      'record:12:no:trim',
      'done',
      'reject-dialog',
      'reject-tool',
    ])
  })

  test('propagates analytics failure before callbacks', () => {
    const events: string[] = []
    const failure = new Error('analytics failed')

    expect(() =>
      cancelPlanApproval(
        {
          recordPlanExit: () => {
            events.push('record')
            throw failure
          },
        },
        {
          planLengthChars: 0,
          planStructureVariant: undefined,
          onDone: () => events.push('done'),
          onReject: () => events.push('reject-dialog'),
          rejectToolUse: () => events.push('reject-tool'),
        },
      ),
    ).toThrow(failure)
    expect(events).toEqual(['record'])
  })
})
