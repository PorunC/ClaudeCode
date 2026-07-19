import { describe, expect, test } from 'bun:test'
import {
  appendSystemContext,
  buildUserContextReminder,
} from './requestContextProjection.js'

describe('request context projection', () => {
  test('appends system context in insertion order and removes empty blocks', () => {
    expect(
      appendSystemContext(['system prompt', ''], {
        gitStatus: 'clean',
        cacheBreaker: 'refresh',
      }),
    ).toEqual([
      'system prompt',
      'gitStatus: clean\ncacheBreaker: refresh',
    ])
    expect(appendSystemContext(['system prompt'], {})).toEqual([
      'system prompt',
    ])
  })

  test('builds the established user-context reminder byte for byte', () => {
    expect(
      buildUserContextReminder({
        claudeMd: 'Project guidance',
        currentDate: "Today's date is 2026-07-20.",
      }),
    ).toBe(
      '<system-reminder>\n' +
        "As you answer the user's questions, you can use the following context:\n" +
        '# claudeMd\n' +
        'Project guidance\n' +
        '# currentDate\n' +
        "Today's date is 2026-07-20.\n\n" +
        '      IMPORTANT: this context may or may not be relevant to your tasks. You should not respond to this context unless it is highly relevant to your task.\n' +
        '</system-reminder>\n',
    )
    expect(buildUserContextReminder({})).toBeNull()
  })
})
