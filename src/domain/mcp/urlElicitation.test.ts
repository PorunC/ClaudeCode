import { describe, expect, test } from 'bun:test'
import { parseMcpUrlElicitations } from './urlElicitation.js'

describe('MCP URL elicitation domain policy', () => {
  test('returns no entries for missing or malformed error data', () => {
    expect(parseMcpUrlElicitations(undefined)).toEqual([])
    expect(parseMcpUrlElicitations(null)).toEqual([])
    expect(parseMcpUrlElicitations('invalid')).toEqual([])
    expect(parseMcpUrlElicitations({})).toEqual([])
    expect(parseMcpUrlElicitations({ elicitations: {} })).toEqual([])
  })

  test('retains valid entries in order while preserving their identities', () => {
    const first = {
      mode: 'url' as const,
      url: 'https://example.test/first',
      elicitationId: 'first',
      message: 'First authorization',
      extension: 'preserved',
    }
    const second = {
      mode: 'url' as const,
      url: 'https://example.test/second',
      elicitationId: 'second',
      message: 'Second authorization',
    }

    const result = parseMcpUrlElicitations({
      elicitations: [
        first,
        null,
        { ...second, mode: 'form' },
        { ...second, url: 42 },
        { ...second, elicitationId: undefined },
        { ...second, message: null },
        second,
      ],
    })

    expect(result).toEqual([first, second])
    expect(result[0]).toBe(first)
    expect(result[1]).toBe(second)
  })

  test('has no SDK, runtime, UI, or service dependencies', async () => {
    const source = await Bun.file(
      new URL('./urlElicitation.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('AppState')
    expect(source).not.toContain('services/')
  })
})
