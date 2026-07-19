import { describe, expect, test } from 'bun:test'
import {
  REMINDER_ATTACHMENT_TYPES,
  routeAttachmentForAPI,
  type AttachmentNormalizationHandlers,
} from './attachmentNormalization.js'

type TestAttachment = { type: string }

function createHandlers(gatedMessages: string[] | null = null): {
  calls: string[]
  handlers: AttachmentNormalizationHandlers<TestAttachment, string>
} {
  const calls: string[] = []
  const project = (name: string) => (attachment: TestAttachment): string[] => {
    calls.push(`${name}:${attachment.type}`)
    return [name]
  }

  return {
    calls,
    handlers: {
      getGatedMessages(attachment) {
        calls.push(`gated:${attachment.type}`)
        return gatedMessages
      },
      projectDirectory: project('directory'),
      projectFile: project('file'),
      projectReminder: project('reminder'),
      projectRelevantMemories: project('relevant-memories'),
      projectQueuedCommand: project('queued-command'),
      projectOutputStyle: project('output-style'),
      projectDiagnostics: project('diagnostics'),
      projectPlanMode: project('plan-mode'),
      projectAutoMode: project('auto-mode'),
      projectMcpResource: project('mcp-resource'),
      projectAsyncHookResponse: project('async-hook-response'),
      projectCompanionIntro: project('companion-intro'),
      reportUnknownAttachment(type) {
        calls.push(`unknown:${type}`)
      },
    },
  }
}

describe('attachment normalization application routing', () => {
  test('gated projections short-circuit every ordinary handler', () => {
    const { calls, handlers } = createHandlers(['gated-result'])

    expect(routeAttachmentForAPI({ type: 'file' }, handlers)).toEqual([
      'gated-result',
    ])
    expect(calls).toEqual(['gated:file'])
  })

  test('routes concrete projection families to their dedicated handlers', () => {
    const cases = [
      ['directory', 'directory'],
      ['file', 'file'],
      ['relevant_memories', 'relevant-memories'],
      ['queued_command', 'queued-command'],
      ['output_style', 'output-style'],
      ['diagnostics', 'diagnostics'],
      ['plan_mode', 'plan-mode'],
      ['auto_mode', 'auto-mode'],
      ['mcp_resource', 'mcp-resource'],
      ['async_hook_response', 'async-hook-response'],
      ['companion_intro', 'companion-intro'],
    ] as const

    for (const [type, expected] of cases) {
      const { calls, handlers } = createHandlers()
      expect(routeAttachmentForAPI({ type }, handlers)).toEqual([expected])
      expect(calls).toEqual([`gated:${type}`, `${expected}:${type}`])
    }
  })

  test('routes all reminder variants through one established projector', () => {
    for (const type of REMINDER_ATTACHMENT_TYPES) {
      const { calls, handlers } = createHandlers()
      expect(routeAttachmentForAPI({ type }, handlers)).toEqual(['reminder'])
      expect(calls).toEqual([`gated:${type}`, `reminder:${type}`])
    }
  })

  test('keeps removed attachment types silent for resumed sessions', () => {
    for (const type of [
      'autocheckpointing',
      'background_task_status',
      'todo',
      'task_progress',
      'ultramemory',
    ]) {
      const { calls, handlers } = createHandlers()
      expect(routeAttachmentForAPI({ type }, handlers)).toEqual([])
      expect(calls).toEqual([`gated:${type}`])
    }
  })

  test('reports gated variants only when composition leaves them unhandled', () => {
    for (const type of ['teammate_mailbox', 'team_context', 'skill_discovery']) {
      const { calls, handlers } = createHandlers()
      expect(routeAttachmentForAPI({ type }, handlers)).toEqual([])
      expect(calls).toEqual([`gated:${type}`, `unknown:${type}`])
    }
  })

  test('reports unknown attachment types after all compatibility checks', () => {
    const { calls, handlers } = createHandlers()

    expect(routeAttachmentForAPI({ type: 'future_attachment' }, handlers)).toEqual(
      [],
    )
    expect(calls).toEqual([
      'gated:future_attachment',
      'unknown:future_attachment',
    ])
  })

  test('reports a file variant that its concrete projector cannot handle', () => {
    const { calls, handlers } = createHandlers()
    const handlersWithUnsupportedFile = {
      ...handlers,
      projectFile() {
        calls.push('file:unsupported')
        return null
      },
    }

    expect(
      routeAttachmentForAPI({ type: 'file' }, handlersWithUnsupportedFile),
    ).toEqual([])
    expect(calls).toEqual([
      'gated:file',
      'file:unsupported',
      'unknown:file',
    ])
  })
})
