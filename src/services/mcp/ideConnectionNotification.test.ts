import { expect, test } from 'bun:test'
import { notifyIdeConnected } from './ideConnectionNotification.js'

test('notifies an IDE client with the current process id', async () => {
  const notifications: unknown[] = []
  const client = {
    async notification(message: unknown) {
      notifications.push(message)
    },
  }

  await notifyIdeConnected(client as never)

  expect(notifications).toEqual([
    {
      method: 'ide_connected',
      params: { pid: process.pid },
    },
  ])
})
