import { expect, test } from 'bun:test'
import {
  sendFeedbackRequest,
  type FeedbackClientDependencies,
} from './feedbackClient.js'

function createDependencies(
  overrides: Partial<FeedbackClientDependencies> = {},
): FeedbackClientDependencies {
  return {
    refreshAuth: async () => {},
    getAuthHeaders: () => ({ headers: { Authorization: 'Bearer test' } }),
    getUserAgent: () => 'test-agent',
    post: async () => ({ status: 200, data: { feedback_id: 'feedback-1' } }),
    isCancel: () => false,
    getAxiosErrorResponse: () => undefined,
    stringify: value => JSON.stringify(value),
    redact: value => `redacted:${value}`,
    logError: () => {},
    ...overrides,
  }
}

test('feedback client sends the established authenticated request', async () => {
  let body: unknown
  let options: unknown
  const signal = new AbortController().signal
  const result = await sendFeedbackRequest(
    { description: 'test' },
    signal,
    createDependencies({
      post: async (_url, requestBody, requestOptions) => {
        body = requestBody
        options = requestOptions
        return { status: 200, data: { feedback_id: 'feedback-1' } }
      },
    }),
  )

  expect(result).toEqual({ success: true, feedbackId: 'feedback-1' })
  expect(body).toEqual({ content: '{"description":"test"}' })
  expect(options).toEqual({
    headers: {
      Authorization: 'Bearer test',
      'Content-Type': 'application/json',
      'User-Agent': 'test-agent',
    },
    timeout: 30000,
    signal,
  })
})

test('feedback client preserves auth, cancellation, and ZDR failure semantics', async () => {
  let posted = false
  const authFailure = await sendFeedbackRequest(
    { description: 'test' },
    undefined,
    createDependencies({
      getAuthHeaders: () => ({ error: 'missing' }),
      post: async () => {
        posted = true
        return { status: 200 }
      },
    }),
  )
  expect(authFailure).toEqual({ success: false })
  expect(posted).toBe(false)

  const cancellation = new Error('cancelled')
  const cancelResult = await sendFeedbackRequest(
    { description: 'test' },
    undefined,
    createDependencies({
      post: async () => {
        throw cancellation
      },
      isCancel: error => error === cancellation,
      logError: () => {
        throw new Error('cancelled errors must not be logged')
      },
    }),
  )
  expect(cancelResult).toEqual({ success: false })

  const zdrResult = await sendFeedbackRequest(
    { description: 'test' },
    undefined,
    createDependencies({
      post: async () => {
        throw new Error('forbidden')
      },
      getAxiosErrorResponse: () => ({
        status: 403,
        data: {
          error: {
            type: 'permission_error',
            message: 'Custom data retention settings are enabled',
          },
        },
      }),
    }),
  )
  expect(zdrResult).toEqual({ success: false, isZdrOrg: true })
})
