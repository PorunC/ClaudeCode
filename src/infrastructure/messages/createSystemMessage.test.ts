import { describe, expect, test } from 'bun:test'
import {
  createAgentsKilledMessage,
  createApiMetricsMessage,
  createAwaySummaryMessage,
  createBridgeStatusMessage,
  createCommandInputMessage,
  createCompactBoundaryMessage,
  createMemorySavedMessage,
  createMicrocompactBoundaryMessage,
  createPermissionRetryMessage,
  createScheduledTaskFireMessage,
  createStopHookSummaryMessage,
  createSystemAPIErrorMessage,
  createSystemMessage,
  createTurnDurationMessage,
} from './createSystemMessage.js'

function expectEnvelope(message: { uuid?: unknown; timestamp?: unknown }): void {
  expect(typeof message.uuid).toBe('string')
  expect(Number.isNaN(Date.parse(message.timestamp as string))).toBe(false)
}

describe('system message infrastructure factory', () => {
  test('constructs informational, permission, bridge, and scheduled events', () => {
    const informational = createSystemMessage(
      'warning',
      'warning',
      'tool-1',
      true,
    )
    expect(informational).toMatchObject({
      type: 'system',
      subtype: 'informational',
      content: 'warning',
      level: 'warning',
      toolUseID: 'tool-1',
      preventContinuation: true,
      isMeta: false,
    })

    const permission = createPermissionRetryMessage(['Read', 'Write'])
    expect(permission).toMatchObject({
      subtype: 'permission_retry',
      content: 'Allowed Read, Write',
      commands: ['Read', 'Write'],
      level: 'info',
    })

    const bridge = createBridgeStatusMessage('https://example.test', 'upgrade')
    expect(bridge).toMatchObject({
      subtype: 'bridge_status',
      content:
        '/remote-control is active. Code in CLI or at https://example.test',
      url: 'https://example.test',
      upgradeNudge: 'upgrade',
    })

    const scheduled = createScheduledTaskFireMessage('run task')
    expect(scheduled).toMatchObject({
      subtype: 'scheduled_task_fire',
      content: 'run task',
    })

    for (const message of [informational, permission, bridge, scheduled]) {
      expectEnvelope(message)
    }
  })

  test('constructs hook, duration, summary, and metrics events', () => {
    const hook = createStopHookSummaryMessage(
      2,
      [{ command: 'verify' }],
      ['failure'],
      true,
      'blocked',
      true,
      'warning',
      'tool-1',
      'Stop',
      25,
    )
    expect(hook).toMatchObject({
      subtype: 'stop_hook_summary',
      hookCount: 2,
      hookInfos: [{ command: 'verify' }],
      hookErrors: ['failure'],
      preventedContinuation: true,
      stopReason: 'blocked',
      hasOutput: true,
      level: 'warning',
      toolUseID: 'tool-1',
      hookLabel: 'Stop',
      totalDurationMs: 25,
    })

    const duration = createTurnDurationMessage(
      50,
      { tokens: 10, limit: 100, nudges: 1 },
      3,
    )
    expect(duration).toMatchObject({
      subtype: 'turn_duration',
      durationMs: 50,
      budgetTokens: 10,
      budgetLimit: 100,
      budgetNudges: 1,
      messageCount: 3,
    })

    const metrics = createApiMetricsMessage({
      ttftMs: 12,
      otps: 34,
      toolCount: 2,
      configWriteCount: 1,
    })
    expect(metrics).toMatchObject({
      subtype: 'api_metrics',
      ttftMs: 12,
      otps: 34,
      toolCount: 2,
      configWriteCount: 1,
    })

    for (const message of [hook, duration, metrics]) expectEnvelope(message)
  })

  test('constructs lifecycle and compact boundary events', () => {
    const away = createAwaySummaryMessage('summary')
    const memory = createMemorySavedMessage(['/tmp/memory.md'])
    const killed = createAgentsKilledMessage()
    const command = createCommandInputMessage('/status')
    const compact = createCompactBoundaryMessage(
      'manual',
      100,
      '00000000-0000-0000-0000-000000000001',
      'context',
      4,
    )
    const microcompact = createMicrocompactBoundaryMessage(
      'auto',
      90,
      10,
      ['tool-1'],
      ['attachment-1'],
    )

    expect(away).toMatchObject({ subtype: 'away_summary', content: 'summary' })
    expect(memory).toMatchObject({
      subtype: 'memory_saved',
      writtenPaths: ['/tmp/memory.md'],
    })
    expect(killed).toMatchObject({ subtype: 'agents_killed' })
    expect(command).toMatchObject({
      subtype: 'local_command',
      content: '/status',
      level: 'info',
    })
    expect(compact).toMatchObject({
      subtype: 'compact_boundary',
      logicalParentUuid: '00000000-0000-0000-0000-000000000001',
      compactMetadata: {
        trigger: 'manual',
        preTokens: 100,
        userContext: 'context',
        messagesSummarized: 4,
      },
    })
    expect(microcompact).toMatchObject({
      subtype: 'microcompact_boundary',
      microcompactMetadata: {
        trigger: 'auto',
        preTokens: 90,
        tokensSaved: 10,
        compactedToolIds: ['tool-1'],
        clearedAttachmentUUIDs: ['attachment-1'],
      },
    })

    for (const message of [
      away,
      memory,
      killed,
      command,
      compact,
      microcompact,
    ]) {
      expectEnvelope(message)
    }
  })

  test('preserves API retry error metadata', () => {
    const cause = new Error('connection')
    const error = Object.assign(new Error('retry'), { cause })
    const message = createSystemAPIErrorMessage(error as never, 1000, 2, 5)

    expect(message).toMatchObject({
      subtype: 'api_error',
      level: 'error',
      cause,
      error,
      retryInMs: 1000,
      retryAttempt: 2,
      maxRetries: 5,
    })
    expectEnvelope(message)
  })

  test('preserves all legacy message facade identities', async () => {
    const legacy = await import('../../utils/messages.js')
    const factories = {
      createAgentsKilledMessage,
      createApiMetricsMessage,
      createAwaySummaryMessage,
      createBridgeStatusMessage,
      createCommandInputMessage,
      createCompactBoundaryMessage,
      createMemorySavedMessage,
      createMicrocompactBoundaryMessage,
      createPermissionRetryMessage,
      createScheduledTaskFireMessage,
      createStopHookSummaryMessage,
      createSystemAPIErrorMessage,
      createSystemMessage,
      createTurnDurationMessage,
    }

    for (const [name, factory] of Object.entries(factories)) {
      expect(legacy[name]).toBe(factory)
    }
  })
})
