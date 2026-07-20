import { describe, expect, test } from 'bun:test'
import { formatSessionEndHookFailure } from './sessionEnd.js'

describe('SessionEnd Hook domain diagnostics', () => {
  test('ignores successful and empty failed results', () => {
    expect(
      formatSessionEndHookFailure({
        command: 'success',
        succeeded: true,
        output: 'ignored',
      }),
    ).toBeUndefined()
    expect(
      formatSessionEndHookFailure({
        command: 'empty',
        succeeded: false,
        output: '',
      }),
    ).toBeUndefined()
  })

  test('preserves command and raw failure output without trimming', () => {
    expect(
      formatSessionEndHookFailure({
        command: 'persist-state',
        succeeded: false,
        output: ' failure output \n',
      }),
    ).toBe(
      'SessionEnd hook [persist-state] failed:  failure output \n\n',
    )
  })
})
