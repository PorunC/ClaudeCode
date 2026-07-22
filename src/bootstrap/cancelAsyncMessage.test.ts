import { expect, test } from 'bun:test'

test('async message cancellation binds the queue only in Bootstrap', async () => {
  const [bootstrapSource, printSource] = await Promise.all([
    Bun.file(new URL('./cancelAsyncMessage.ts', import.meta.url)).text(),
    Bun.file(new URL('../cli/print.ts', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain(
    '../application/queue/cancelAsyncMessage.js',
  )
  expect(bootstrapSource).toContain('../utils/messageQueueManager.js')
  expect(bootstrapSource).toContain('dequeueAllMatching')
  expect(printSource).toContain(
    'cancelAsyncMessage(message.request.message_uuid',
  )
  expect(printSource).not.toContain('dequeueAllMatching')
})
