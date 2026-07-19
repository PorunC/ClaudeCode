import { describe, expect, test } from 'bun:test'
import { recordPermissionContext } from './permissionContextAnalytics.js'

describe('permission-context analytics adapter', () => {
  test('preserves the internal event name and metadata keys', () => {
    const events: Array<{ eventName: string; metadata: unknown }> = []

    recordPermissionContext(
      {
        moment: 'initialization',
        namespace: null,
        toolPermissionContext: 'null',
        containerId: 'container ID not found',
      },
      (eventName, metadata) => events.push({ eventName, metadata }),
    )

    expect(events).toEqual([
      {
        eventName: 'tengu_internal_record_permission_context',
        metadata: {
          moment: 'initialization',
          namespace: null,
          toolPermissionContext: 'null',
          containerId: 'container ID not found',
        },
      },
    ])
  })
})
