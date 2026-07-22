import { expect, test } from 'bun:test'
import { createSubmitFeedback } from './submitFeedback.js'

test('feedback application gate blocks transport in essential traffic mode', async () => {
  let sent = false
  const submit = createSubmitFeedback({
    isEssentialTrafficOnly: () => true,
    send: async () => {
      sent = true
      return { success: true, feedbackId: 'unexpected' }
    },
  })

  await expect(submit({ description: 'test' })).resolves.toEqual({
    success: false,
  })
  expect(sent).toBe(false)
})

test('feedback application delegates reports and cancellation signals', async () => {
  const signal = new AbortController().signal
  let received: unknown
  let receivedSignal: AbortSignal | undefined
  const submit = createSubmitFeedback({
    isEssentialTrafficOnly: () => false,
    send: async (data, requestSignal) => {
      received = data
      receivedSignal = requestSignal
      return { success: true, feedbackId: 'feedback-1' }
    },
  })

  await expect(submit({ description: 'test' }, signal)).resolves.toEqual({
    success: true,
    feedbackId: 'feedback-1',
  })
  expect(received).toEqual({ description: 'test' })
  expect(receivedSignal).toBe(signal)
})
