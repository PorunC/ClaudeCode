import { describe, expect, test } from 'bun:test'
import {
  createElicitationHookOutputParser,
  type ElicitationHookExecutionResult,
  type ElicitationSyncHookOutput,
} from './parseElicitationHookOutput.js'

type Content = Record<string, unknown>

function execution(
  overrides: Partial<ElicitationHookExecutionResult> = {},
): ElicitationHookExecutionResult {
  return {
    command: 'elicitation.sh',
    succeeded: true,
    output: '{}',
    blocked: false,
    ...overrides,
  }
}

function createParser(
  parsed: ElicitationSyncHookOutput<Content> | undefined,
  inputs: string[] = [],
) {
  return createElicitationHookOutputParser<Content>({
    parseSyncHookOutput(json) {
      inputs.push(json)
      return parsed
    },
  })
}

describe('elicitation hook output application parser', () => {
  test('prioritizes an unsuccessful blocked result without parsing', () => {
    const inputs: string[] = []
    const parse = createParser(undefined, inputs)

    expect(
      parse(
        execution({
          succeeded: false,
          blocked: true,
          output: 'blocked on exit',
        }),
        'Elicitation',
      ),
    ).toEqual({
      blockingError: {
        blockingError: 'blocked on exit',
        command: 'elicitation.sh',
      },
    })
    expect(inputs).toEqual([])
  })

  test('preserves the blocked exit fallback for empty output', () => {
    const parse = createParser(undefined)

    expect(
      parse(
        execution({ succeeded: false, blocked: true, output: '' }),
        'Elicitation',
      ),
    ).toEqual({
      blockingError: {
        blockingError: 'Elicitation blocked by hook',
        command: 'elicitation.sh',
      },
    })
  })

  test.each(['', '  \n', 'plain text'])(
    'silently ignores non-structured output %p',
    output => {
      const inputs: string[] = []
      const parse = createParser(undefined, inputs)

      expect(parse(execution({ output }), 'Elicitation')).toEqual({})
      expect(inputs).toEqual([])
    },
  )

  test('trims structured output before parsing and ignores async output', () => {
    const inputs: string[] = []
    const parse = createParser(undefined, inputs)

    expect(
      parse(execution({ output: '  {"async":true}\n' }), 'Elicitation'),
    ).toEqual({})
    expect(inputs).toEqual(['{"async":true}'])
  })

  test('silently ignores parser and schema failures', () => {
    const parse = createElicitationHookOutputParser({
      parseSyncHookOutput() {
        throw new SyntaxError('invalid')
      },
    })

    expect(parse(execution({ output: '{bad' }), 'Elicitation')).toEqual({})
  })

  test('maps top-level JSON blocking before hook-specific output', () => {
    const parse = createParser({
      decision: 'block',
      reason: 'blocked by JSON',
      hookSpecificOutput: {
        hookEventName: 'Elicitation',
        action: 'accept',
      },
    })

    expect(parse(execution(), 'Elicitation')).toEqual({
      blockingError: {
        blockingError: 'blocked by JSON',
        command: 'elicitation.sh',
      },
    })
  })

  test('uses the JSON block fallback when a successful result is marked blocked', () => {
    const parse = createParser({})

    expect(
      parse(execution({ succeeded: true, blocked: true }), 'Elicitation'),
    ).toEqual({
      blockingError: {
        blockingError: 'Elicitation blocked by hook',
        command: 'elicitation.sh',
      },
    })
  })

  test('requires a matching event and action', () => {
    expect(
      createParser({
        hookSpecificOutput: {
          hookEventName: 'ElicitationResult',
          action: 'accept',
        },
      })(execution(), 'Elicitation'),
    ).toEqual({})
    expect(
      createParser({
        hookSpecificOutput: { hookEventName: 'Elicitation' },
      })(execution(), 'Elicitation'),
    ).toEqual({})
  })

  test('returns an accepted response with its content', () => {
    const content = { answer: 42 }
    const parse = createParser({
      hookSpecificOutput: {
        hookEventName: 'Elicitation',
        action: 'accept',
        content,
      },
    })

    expect(parse(execution(), 'Elicitation')).toEqual({
      response: { action: 'accept', content },
    })
  })

  test.each([
    ['Elicitation', 'Elicitation denied by hook'],
    ['ElicitationResult', 'Elicitation result blocked by hook'],
  ] as const)(
    'uses the %s decline fallback',
    (expectedEventName, blockingError) => {
      const parse = createParser({
        hookSpecificOutput: {
          hookEventName: expectedEventName,
          action: 'decline',
        },
      })

      expect(parse(execution(), expectedEventName)).toEqual({
        response: { action: 'decline', content: undefined },
        blockingError: {
          blockingError,
          command: 'elicitation.sh',
        },
      })
    },
  )
})
