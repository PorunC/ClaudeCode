import { describe, expect, test } from 'bun:test'
import {
  AGENT_MCP_READINESS_POLL_INTERVAL_MS,
  waitForAgentMcpReadiness,
  type AgentMcpReadinessSnapshot,
} from './agentMcpReadiness.js'

function snapshot(
  clients: AgentMcpReadinessSnapshot['clients'],
  toolNames: AgentMcpReadinessSnapshot['toolNames'],
): AgentMcpReadinessSnapshot {
  return { clients, toolNames }
}

describe('Agent MCP readiness application flow', () => {
  test('uses an already-ready snapshot without polling', async () => {
    const trace: string[] = []
    const result = await waitForAgentMcpReadiness({
      requiredServerPatterns: ['slack'],
      initialSnapshot: snapshot(
        [{ name: 'slack', status: 'connected' }],
        ['mcp__slack__send'],
      ),
      dependencies: {
        now: () => {
          trace.push('now')
          throw new Error('ready snapshots must not read the clock')
        },
        sleep: async () => {
          throw new Error('ready snapshots must not sleep')
        },
        readSnapshot: () => {
          throw new Error('ready snapshots must not reread state')
        },
      },
    })

    expect(result).toEqual({
      availableServers: ['slack'],
      missingPatterns: [],
    })
    expect(trace).toEqual([])
  })

  test('polls pending servers and stops after they become ready', async () => {
    const trace: string[] = []
    let nowCalls = 0
    const result = await waitForAgentMcpReadiness({
      requiredServerPatterns: ['slack'],
      initialSnapshot: snapshot(
        [{ name: 'slack', status: 'pending' }],
        [],
      ),
      dependencies: {
        now: () => {
          trace.push('now')
          nowCalls += 1
          return 0
        },
        sleep: async milliseconds => {
          trace.push(`sleep:${milliseconds}`)
        },
        readSnapshot: () => {
          trace.push('read')
          return snapshot(
            [{ name: 'slack', status: 'connected' }],
            ['mcp__slack__send'],
          )
        },
      },
    })

    expect(result).toEqual({
      availableServers: ['slack'],
      missingPatterns: [],
    })
    expect(nowCalls).toBe(2)
    expect(trace).toEqual(['now', 'now', `sleep:${AGENT_MCP_READINESS_POLL_INTERVAL_MS}`, 'read'])
  })

  test('stops polling after a required server fails and returns missing patterns', async () => {
    const trace: string[] = []
    const result = await waitForAgentMcpReadiness({
      requiredServerPatterns: ['slack'],
      initialSnapshot: snapshot(
        [{ name: 'slack', status: 'pending' }],
        [],
      ),
      dependencies: {
        now: () => 0,
        sleep: async () => trace.push('sleep'),
        readSnapshot: () => {
          trace.push('read')
          return snapshot([{ name: 'slack', status: 'failed' }], [])
        },
      },
    })

    expect(result).toEqual({
      availableServers: [],
      missingPatterns: ['slack'],
    })
    expect(trace).toEqual(['sleep', 'read'])
  })

  test('honors the deadline without an extra poll', async () => {
    let nowCalls = 0
    const result = await waitForAgentMcpReadiness({
      requiredServerPatterns: ['slack'],
      initialSnapshot: snapshot(
        [{ name: 'slack', status: 'pending' }],
        [],
      ),
      maxWaitMs: 30,
      pollIntervalMs: 5,
      dependencies: {
        now: () => {
          nowCalls += 1
          return nowCalls === 1 ? 0 : 30
        },
        sleep: async () => {
          throw new Error('deadline should prevent polling')
        },
        readSnapshot: () => {
          throw new Error('deadline should prevent rereading state')
        },
      },
    })

    expect(result.missingPatterns).toEqual(['slack'])
    expect(nowCalls).toBe(2)
  })
})
