import { describe, expect, test } from 'bun:test'
import {
  sendTranscriptShareRequest,
  type TranscriptShareClientDependencies,
} from './transcriptShareClient.js'

function createDependencies(
  overrides: Partial<TranscriptShareClientDependencies> = {},
): TranscriptShareClientDependencies {
  return {
    refreshAuth: async () => {},
    getAuthHeaders: () => ({ headers: { Authorization: 'Bearer test' } }),
    getUserAgent: () => 'test-agent',
    post: async () => ({ status: 201, data: { transcript_id: 'id-1' } }),
    ...overrides,
  }
}

describe('transcript share HTTP infrastructure', () => {
  test('refreshes auth and sends the established request shape', async () => {
    let body: unknown
    let options: unknown
    let refreshed = false
    const result = await sendTranscriptShareRequest(
      { content: 'redacted', appearanceId: 'appearance-1' },
      createDependencies({
        refreshAuth: async () => {
          refreshed = true
        },
        post: async (_url, value, requestOptions) => {
          body = value
          options = requestOptions
          return { status: 200, data: { transcript_id: 'id-1' } }
        },
      }),
    )

    expect(refreshed).toBe(true)
    expect(result).toEqual({ success: true, transcriptId: 'id-1' })
    expect(body).toEqual({ content: 'redacted', appearance_id: 'appearance-1' })
    expect(options).toEqual({
      headers: {
        Authorization: 'Bearer test',
        'Content-Type': 'application/json',
        'User-Agent': 'test-agent',
      },
      timeout: 30000,
    })
  })

  test('returns failure without posting when auth headers are unavailable', async () => {
    let posted = false
    const result = await sendTranscriptShareRequest(
      { content: 'redacted', appearanceId: 'appearance-2' },
      createDependencies({
        getAuthHeaders: () => ({ error: 'not-authenticated' }),
        post: async () => {
          posted = true
          return { status: 200 }
        },
      }),
    )

    expect(result).toEqual({ success: false })
    expect(posted).toBe(false)
  })
})
