import { describe, expect, test } from 'bun:test'
import { createApiRequestMetadata } from './requestMetadata.js'

describe('API request metadata', () => {
  test('combines extra metadata with the current request identity', () => {
    expect(
      createApiRequestMetadata({
        extra: { source: 'test' },
        deviceId: 'device-id',
        accountUuid: 'account-id',
        sessionId: 'session-id',
      }),
    ).toEqual({
      user_id:
        '{"source":"test","device_id":"device-id","account_uuid":"account-id","session_id":"session-id"}',
    })
  })

  test('does not allow extra metadata to replace identity fields', () => {
    const metadata = createApiRequestMetadata({
      extra: {
        device_id: 'extra-device',
        account_uuid: 'extra-account',
        session_id: 'extra-session',
      },
      deviceId: 'current-device',
      accountUuid: 'current-account',
      sessionId: 'current-session',
    })

    expect(JSON.parse(metadata.user_id)).toEqual({
      device_id: 'current-device',
      account_uuid: 'current-account',
      session_id: 'current-session',
    })
  })

  test('uses the supplied serializer', () => {
    const values: unknown[] = []
    const metadata = createApiRequestMetadata(
      {
        extra: {},
        deviceId: 'device-id',
        accountUuid: '',
        sessionId: 'session-id',
      },
      value => {
        values.push(value)
        return 'serialized'
      },
    )

    expect(metadata).toEqual({ user_id: 'serialized' })
    expect(values).toHaveLength(1)
  })
})
