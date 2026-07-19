import { describe, expect, test } from 'bun:test'
import {
  recordApiLoggingEvent,
  recordApiOpenTelemetryEvent,
} from './apiLoggingSinks.js'

describe('API logging sink adapters', () => {
  test('forwards analytics event identity and metadata', () => {
    const events: unknown[] = []
    const metadata = { model: 'claude', durationMs: 10 }

    recordApiLoggingEvent('tengu_api_success', metadata, (name, value) => {
      events.push({ name, metadata: value })
    })

    expect(events).toEqual([
      { name: 'tengu_api_success', metadata },
    ])
  })

  test('forwards OpenTelemetry event identity and attributes', async () => {
    const events: unknown[] = []
    await recordApiOpenTelemetryEvent(
      'api_request',
      { model: 'claude' },
      async (name, metadata) => {
        events.push({ name, metadata })
      },
    )

    expect(events).toEqual([
      { name: 'api_request', metadata: { model: 'claude' } },
    ])
  })
})
