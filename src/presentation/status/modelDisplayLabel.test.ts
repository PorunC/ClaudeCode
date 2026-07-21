import { describe, expect, test } from 'bun:test'
import stripAnsi from 'strip-ansi'
import { formatModelDisplayLabel } from './modelDisplayLabel.js'

describe('model display label presentation', () => {
  test('preserves the base model label', () => {
    expect(
      formatModelDisplayLabel({
        baseLabel: 'sonnet (claude-sonnet-4-6)',
        claudeAiDefaultDescription: null,
      }),
    ).toBe('sonnet (claude-sonnet-4-6)')
  })

  test('formats the Claude.ai default description', () => {
    expect(
      stripAnsi(
        formatModelDisplayLabel({
          baseLabel: 'Default (legacy description)',
          claudeAiDefaultDescription:
            'Sonnet 4.6 · Best for everyday tasks',
        }),
      ),
    ).toBe('Default Sonnet 4.6 · Best for everyday tasks')
  })

  test('does not own model, auth, or configuration reads', async () => {
    const source = await Bun.file(
      new URL('./modelDisplayLabel.ts', import.meta.url),
    ).text()
    expect(source).not.toContain('modelDisplayString')
    expect(source).not.toContain('isClaudeAISubscriber')
    expect(source).not.toContain('/utils/')
    expect(source).not.toContain('/infrastructure/')
    expect(source).not.toContain('/bootstrap/')
    expect(source).not.toContain('process.')
  })
})
