import { expect, test } from 'bun:test'
import { createHooksConfigCommandRuntime } from './hooksConfigCommand.js'

test('composes hook command side effects and preserves tool-name ordering', () => {
  const permissionContext = { mode: 'default' }
  const events: unknown[] = []
  const runtime = createHooksConfigCommandRuntime({
    recordOpen() {
      events.push('open')
    },
    getTools(received) {
      events.push(['tools', received])
      return [{ name: 'Bash' }, { name: 'Read' }, { name: 'Bash' }]
    },
  })

  expect(Object.isFrozen(runtime)).toBe(true)
  runtime.recordOpen()
  expect(runtime.listToolNames(permissionContext)).toEqual([
    'Bash',
    'Read',
    'Bash',
  ])
  expect(events).toEqual(['open', ['tools', permissionContext]])
})
