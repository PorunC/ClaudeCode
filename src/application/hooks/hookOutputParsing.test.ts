import { describe, expect, test } from 'bun:test'
import {
  createHookOutputParser,
  type HookOutputParsingDependencies,
} from './hookOutputParsing.js'

type TestHookOutput = {
  continue?: boolean
  stopReason?: string
}

function createDependencies(
  logs: string[],
  overrides: Partial<HookOutputParsingDependencies<TestHookOutput>> = {},
): HookOutputParsingDependencies<TestHookOutput> {
  return {
    parseJson: JSON.parse,
    stringifyPrettyJson: value => JSON.stringify(value, null, 2),
    validateJson: value => ({
      success: true,
      data: value as TestHookOutput,
    }),
    logDebug: message => logs.push(message),
    ...overrides,
  }
}

describe('hook output parsing application flow', () => {
  test('preserves non-JSON command output without parsing it', () => {
    const logs: string[] = []
    const parser = createHookOutputParser(
      createDependencies(logs, {
        parseJson: () => {
          throw new Error('must not parse')
        },
      }),
    )
    const stdout = '  ordinary output\n'

    expect(parser.parseHookOutput(stdout)).toEqual({ plainText: stdout })
    expect(logs).toEqual([
      'Hook output does not start with {, treating as plain text',
    ])
  })

  test('returns validated command JSON and preserves adapter order', () => {
    const events: string[] = []
    const parsed = { continue: false, stopReason: 'stop' }
    const normalized = { continue: false, stopReason: 'normalized' }
    const parser = createHookOutputParser({
      parseJson(value) {
        events.push(`parse:${value}`)
        return parsed
      },
      stringifyPrettyJson: value => JSON.stringify(value, null, 2),
      validateJson(value) {
        events.push(`validate:${value === parsed}`)
        return { success: true, data: normalized }
      },
      logDebug(message) {
        events.push(`log:${message}`)
      },
    })

    expect(parser.parseHookOutput('  {"continue":false}  ')).toEqual({
      json: normalized,
    })
    expect(events).toEqual([
      'parse:{"continue":false}',
      'validate:true',
      'log:Successfully parsed and validated hook JSON output',
    ])
  })

  test('formats command schema failures and retains raw stdout', () => {
    const logs: string[] = []
    const stdout = ' {"decision":"invalid"} '
    const parser = createHookOutputParser(
      createDependencies(logs, {
        validateJson: () => ({
          success: false,
          issues: [
            {
              path: ['decision'],
              message: 'Invalid option',
            },
          ],
        }),
      }),
    )

    const result = parser.parseHookOutput(stdout)

    expect(result.plainText).toBe(stdout)
    expect(result.validationError).toContain(
      'Hook JSON output validation failed:\n  - decision: Invalid option',
    )
    expect(result.validationError).toContain(
      'The hook\'s output was: {\n  "decision": "invalid"\n}',
    )
    expect(result.validationError).toContain('\n\nExpected schema:\n{')
    expect(logs).toEqual([result.validationError!])
  })

  test('falls back to raw command output after a JSON parse failure', () => {
    const logs: string[] = []
    const parser = createHookOutputParser(
      createDependencies(logs, {
        parseJson: () => {
          throw new SyntaxError('bad json')
        },
      }),
    )

    expect(parser.parseHookOutput('{bad')).toEqual({ plainText: '{bad' })
    expect(logs).toEqual([
      'Failed to parse hook output as JSON: SyntaxError: bad json',
    ])
  })

  test('treats an empty HTTP body as a validated empty object', () => {
    const events: string[] = []
    const normalized = { continue: true }
    const parser = createHookOutputParser({
      parseJson() {
        throw new Error('must not parse')
      },
      stringifyPrettyJson: value => JSON.stringify(value, null, 2),
      validateJson(value) {
        events.push(`validate:${JSON.stringify(value)}`)
        return { success: true, data: normalized }
      },
      logDebug(message) {
        events.push(`log:${message}`)
      },
    })

    expect(parser.parseHttpHookOutput(' \n')).toEqual({ json: normalized })
    expect(events).toEqual([
      'validate:{}',
      'log:HTTP hook returned empty body, treating as empty JSON object',
    ])
  })

  test('rejects and truncates a non-JSON HTTP body', () => {
    const logs: string[] = []
    const body = ` ${'x'.repeat(201)} `
    const parser = createHookOutputParser(createDependencies(logs))
    const validationError =
      `HTTP hook must return JSON, but got non-JSON response body: ` +
      `${'x'.repeat(200)}\u2026`

    expect(parser.parseHttpHookOutput(body)).toEqual({ validationError })
    expect(logs).toEqual([validationError])
  })

  test('returns HTTP schema failures without the command schema hint', () => {
    const logs: string[] = []
    const parser = createHookOutputParser(
      createDependencies(logs, {
        validateJson: () => ({
          success: false,
          issues: [{ path: ['bad'], message: 'Unknown key' }],
        }),
      }),
    )

    const result = parser.parseHttpHookOutput('{"bad":true}')

    expect(result.validationError).toBe(
      'Hook JSON output validation failed:\n  - bad: Unknown key\n\n' +
        'The hook\'s output was: {\n  "bad": true\n}',
    )
    expect(result.validationError).not.toContain('Expected schema')
    expect(logs).toEqual([result.validationError!])
  })

  test('returns an HTTP-specific error after malformed JSON', () => {
    const logs: string[] = []
    const parser = createHookOutputParser(
      createDependencies(logs, {
        parseJson: () => {
          throw new SyntaxError('bad json')
        },
      }),
    )
    const validationError =
      'HTTP hook must return valid JSON, but parsing failed: ' +
      'SyntaxError: bad json'

    expect(parser.parseHttpHookOutput('{bad')).toEqual({ validationError })
    expect(logs).toEqual([validationError])
  })
})
