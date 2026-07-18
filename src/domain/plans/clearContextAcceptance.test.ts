import { describe, expect, test } from 'bun:test'
import {
  buildPlanImplementationPrompt,
  getClearContextPermissionMode,
} from './clearContextAcceptance.js'

describe('clear-context plan acceptance domain rules', () => {
  test('maps approval outcomes to the established execution modes', () => {
    expect(
      getClearContextPermissionMode('yes-bypass-permissions', false),
    ).toBe('bypassPermissions')
    expect(getClearContextPermissionMode('yes-accept-edits', false)).toBe(
      'acceptEdits',
    )
    expect(
      getClearContextPermissionMode('yes-auto-clear-context', true),
    ).toBe('auto')
    expect(
      getClearContextPermissionMode('yes-auto-clear-context', false),
    ).toBe('default')
    expect(
      getClearContextPermissionMode('yes-resume-auto-mode', true),
    ).toBe('default')
  })

  test('builds the base implementation prompt with the transcript hint', () => {
    expect(
      buildPlanImplementationPrompt({
        plan: 'Implement auth',
        transcriptPath: '/tmp/session.jsonl',
      }),
    ).toBe(
      'Implement the following plan:\n\nImplement auth\n\nIf you need specific details from before exiting plan mode (like exact code snippets, error messages, or content you generated), read the full transcript at: /tmp/session.jsonl',
    )
  })

  test('keeps verification, team, and feedback suffixes in order', () => {
    expect(
      buildPlanImplementationPrompt({
        plan: 'Implement auth',
        transcriptPath: '/tmp/session.jsonl',
        verificationInstruction: '\n\nVerify the implementation.',
        teamCreateToolName: 'TeamCreate',
        feedback: 'also update docs',
      }),
    ).toBe(
      'Implement the following plan:\n\nImplement auth\n\nVerify the implementation.\n\nIf you need specific details from before exiting plan mode (like exact code snippets, error messages, or content you generated), read the full transcript at: /tmp/session.jsonl\n\nIf this plan can be broken down into multiple independent tasks, consider using the TeamCreate tool to create a team and parallelize the work.\n\nUser feedback on this plan: also update docs',
    )
  })
})
