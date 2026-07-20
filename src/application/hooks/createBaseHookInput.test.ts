import { describe, expect, test } from 'bun:test'
import {
  createBaseHookInput,
  type BaseHookInputDependencies,
} from './createBaseHookInput.js'

function createDependencies(events: string[]): BaseHookInputDependencies {
  return {
    getSessionId() {
      events.push('session')
      return 'session-from-state'
    },
    getMainThreadAgentType() {
      events.push('main-agent-type')
      return 'main-agent'
    },
    getTranscriptPathForSession(sessionId) {
      events.push(`transcript:${sessionId}`)
      return `/transcripts/${sessionId}.jsonl`
    },
    getCwd() {
      events.push('cwd')
      return '/workspace'
    },
  }
}

describe('base hook input application use case', () => {
  test('resolves state fallbacks in legacy reader order', () => {
    const events: string[] = []

    const input = createBaseHookInput(createDependencies(events), 'plan')

    expect(input).toEqual({
      session_id: 'session-from-state',
      transcript_path: '/transcripts/session-from-state.jsonl',
      cwd: '/workspace',
      permission_mode: 'plan',
      agent_id: undefined,
      agent_type: 'main-agent',
    })
    expect(Object.keys(input)).toEqual([
      'session_id',
      'transcript_path',
      'cwd',
      'permission_mode',
      'agent_id',
      'agent_type',
    ])
    expect(events).toEqual([
      'session',
      'main-agent-type',
      'transcript:session-from-state',
      'cwd',
    ])
  })

  test('uses supplied session and subagent values without reading fallbacks', () => {
    const events: string[] = []

    const input = createBaseHookInput(
      createDependencies(events),
      undefined,
      'supplied-session',
      { agentId: 'agent-1', agentType: 'reviewer' },
    )

    expect(input).toEqual({
      session_id: 'supplied-session',
      transcript_path: '/transcripts/supplied-session.jsonl',
      cwd: '/workspace',
      permission_mode: undefined,
      agent_id: 'agent-1',
      agent_type: 'reviewer',
    })
    expect(events).toEqual(['transcript:supplied-session', 'cwd'])
  })

  test('preserves nullish fallback semantics for empty supplied values', () => {
    const events: string[] = []

    const input = createBaseHookInput(
      createDependencies(events),
      '',
      '',
      { agentId: '', agentType: '' },
    )

    expect(input).toEqual({
      session_id: '',
      transcript_path: '/transcripts/.jsonl',
      cwd: '/workspace',
      permission_mode: '',
      agent_id: '',
      agent_type: '',
    })
    expect(events).toEqual(['transcript:', 'cwd'])
  })
})
