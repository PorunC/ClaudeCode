import { expect, test } from 'bun:test'
import type { PlanImplementationMessage } from '../infrastructure/plans/planImplementationMessage.js'
import { createClearContextPlanAcceptance } from './clearContextPlanAcceptance.js'

test('clear-context composition creates the message before publishing initial state', () => {
  const events: string[] = []
  const message = {
    type: 'user',
    message: { content: 'implementation prompt' },
    planContent: 'source plan',
  } as PlanImplementationMessage
  let initialMessage: unknown

  const accept = createClearContextPlanAcceptance({
    application: {
      isAutoModeEnabled: () => false,
      activateAutoMode: () => {},
      recordPlanExit: () => events.push('record'),
      getTranscriptPath: () => '/tmp/session.jsonl',
      getTeamCreateToolName: () => undefined,
      verificationInstruction: '',
      markExitedPlanMode: () => events.push('mark-exited'),
    },
    createImplementationMessage: (content, planContent) => {
      events.push(`message:${content}:${planContent}`)
      return message
    },
  })

  accept({
    outcome: 'yes-accept-edits',
    plan: 'source plan',
    planStructureVariant: undefined,
    setPendingInitialMessage: value => {
      initialMessage = value
      events.push('initial-state')
    },
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    rejectToolUse: () => events.push('reject-tool'),
  })

  expect(initialMessage).toEqual({
    message,
    clearContext: true,
    mode: 'acceptEdits',
    allowedPrompts: undefined,
  })
  expect(events).toEqual([
    'record',
    'message:Implement the following plan:\n\nsource plan\n\nIf you need specific details from before exiting plan mode (like exact code snippets, error messages, or content you generated), read the full transcript at: /tmp/session.jsonl:source plan',
    'initial-state',
    'mark-exited',
    'done',
    'reject-dialog',
    'reject-tool',
  ])
})
