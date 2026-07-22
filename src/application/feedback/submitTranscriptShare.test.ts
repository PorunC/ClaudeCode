import { describe, expect, test } from 'bun:test'
import {
  createSubmitTranscriptShare,
  type SubmitTranscriptShareDependencies,
} from './submitTranscriptShare.js'

function createDependencies(
  overrides: Partial<SubmitTranscriptShareDependencies> = {},
): SubmitTranscriptShareDependencies {
  return {
    normalizeMessages: () => [{ role: 'user', content: 'hello' }],
    extractAgentIds: () => ['agent-1'],
    loadSubagentTranscripts: async () => ({
      'agent-1': [{ type: 'assistant', message: { content: 'subagent' } }],
    }),
    loadRawTranscript: async () => '{"type":"user"}',
    version: () => 'test-version',
    platform: () => 'test-platform',
    stringify: value => JSON.stringify(value),
    redact: value => `redacted:${value}`,
    send: async () => ({ success: true, transcriptId: 'transcript-1' }),
    logInfo: () => {},
    logError: () => {},
    ...overrides,
  }
}

describe('submit transcript share application use case', () => {
  test('collects, redacts, and sends the composed payload', async () => {
    let request: { content: string; appearanceId: string } | undefined
    const logs: string[] = []
    const submit = createSubmitTranscriptShare(
      createDependencies({
        send: async value => {
          request = value
          return { success: true, transcriptId: 'transcript-1' }
        },
        logInfo: message => logs.push(message),
      }),
    )

    await expect(
      submit(
        [{ type: 'user', message: { content: 'hello' } }],
        'memory_survey',
        'appearance-1',
      ),
    ).resolves.toEqual({ success: true, transcriptId: 'transcript-1' })
    expect(request?.appearanceId).toBe('appearance-1')
    expect(request?.content).toContain('redacted:')
    expect(request?.content).toContain('test-version')
    expect(request?.content).toContain('test-platform')
    expect(request?.content).toContain('memory_survey')
    expect(logs).toEqual([
      'Collecting transcript for sharing',
      'Transcript shared successfully',
    ])
  })

  test('converts collection failures to the historical failed result', async () => {
    const error = new Error('load failed')
    const errors: unknown[] = []
    const submit = createSubmitTranscriptShare(
      createDependencies({
        loadRawTranscript: async () => {
          throw error
        },
        logError: value => errors.push(value),
      }),
    )

    await expect(
      submit([], 'good_feedback_survey', 'appearance-2'),
    ).resolves.toEqual({ success: false })
    expect(errors).toEqual([error])
  })
})
