import { describe, expect, test } from 'bun:test'
import { extractTeammateOptions } from './teammateOptions.js'

describe('teammate CLI option projection', () => {
  test('keeps supported teammate fields and mode values', () => {
    expect(
      extractTeammateOptions({
        agentId: 'agent-1',
        agentName: 'reviewer',
        teamName: 'platform',
        agentColor: 'blue',
        planModeRequired: true,
        parentSessionId: 'session-1',
        teammateMode: 'in-process',
        agentType: 'worker',
        ignored: 'value',
      }),
    ).toEqual({
      agentId: 'agent-1',
      agentName: 'reviewer',
      teamName: 'platform',
      agentColor: 'blue',
      planModeRequired: true,
      parentSessionId: 'session-1',
      teammateMode: 'in-process',
      agentType: 'worker',
    })
  })

  test('drops values with invalid types or unsupported modes', () => {
    expect(
      extractTeammateOptions({
        agentId: 1,
        agentName: null,
        teamName: false,
        agentColor: ['blue'],
        planModeRequired: 'yes',
        parentSessionId: 2,
        teammateMode: 'process',
        agentType: {},
      }),
    ).toEqual({
      agentId: undefined,
      agentName: undefined,
      teamName: undefined,
      agentColor: undefined,
      planModeRequired: undefined,
      parentSessionId: undefined,
      teammateMode: undefined,
      agentType: undefined,
    })
  })

  test('returns an empty projection for non-object options', () => {
    expect(extractTeammateOptions(null)).toEqual({})
    expect(extractTeammateOptions('options')).toEqual({})
  })
})
