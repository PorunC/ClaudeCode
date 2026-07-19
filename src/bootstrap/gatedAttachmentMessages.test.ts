import { feature } from 'bun:bundle'
import { describe, expect, test } from 'bun:test'
import { buildTeamContextReminder } from '../domain/conversation/gatedAttachmentMessages.js'
import type { UserMessage } from '../types/message.js'
import type { Attachment } from '../utils/attachments.js'
import { getGatedAttachmentMessages } from './gatedAttachmentMessages.js'

function messageText(messages: UserMessage[]): string {
  expect(messages).toHaveLength(1)
  const content = messages[0]!.message.content
  if (typeof content !== 'string') {
    throw new Error('Expected string attachment content')
  }
  return content
}

function withEnvironment(
  name: string,
  value: string | undefined,
  run: () => void,
): void {
  const previous = process.env[name]
  try {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
    run()
  } finally {
    if (previous === undefined) delete process.env[name]
    else process.env[name] = previous
  }
}

describe('gated attachment message composition', () => {
  test('leaves ordinary attachments for the main projector', () => {
    expect(
      getGatedAttachmentMessages({
        type: 'opened_file_in_ide',
        filename: 'src/app.ts',
      }),
    ).toBeNull()
  })

  test('binds the agent-team gate to team context projection', () => {
    const attachment: Attachment = {
      type: 'team_context',
      agentId: 'agent-1',
      agentName: 'reviewer',
      teamName: 'platform',
      teamConfigPath: '/tmp/team.json',
      taskListPath: '/tmp/tasks.json',
    }

    withEnvironment('USER_TYPE', 'ant', () => {
      const messages = getGatedAttachmentMessages(attachment)
      expect(messages).not.toBeNull()
      expect(messageText(messages!)).toBe(buildTeamContextReminder(attachment))
    })
  })

  test('binds the skill-search compile gate without fallback output', () => {
    const messages = getGatedAttachmentMessages({
      type: 'skill_discovery',
      skills: [{ name: 'typescript', description: 'TypeScript rules' }],
      signal: {} as never,
      source: 'native',
    })

    if (feature('EXPERIMENTAL_SKILL_SEARCH')) {
      expect(messageText(messages!)).toContain(
        '- typescript: TypeScript rules',
      )
    } else {
      expect(messages).toBeNull()
    }
  })

  test('force-enables task reminders through the established environment gate', () => {
    withEnvironment('CLAUDE_CODE_ENABLE_TASKS', 'true', () => {
      const messages = getGatedAttachmentMessages({
        type: 'task_reminder',
        content: [],
        itemCount: 0,
      })
      expect(messageText(messages!)).toContain(
        "The task tools haven't been used recently.",
      )
    })
  })

  test('reads the verify-plan environment switch lazily', () => {
    withEnvironment('CLAUDE_CODE_VERIFY_PLAN', undefined, () => {
      const messages = getGatedAttachmentMessages({
        type: 'verify_plan_reminder',
      })
      expect(messageText(messages!)).toContain('call the "" tool directly')
    })
    withEnvironment('CLAUDE_CODE_VERIFY_PLAN', 'true', () => {
      const messages = getGatedAttachmentMessages({
        type: 'verify_plan_reminder',
      })
      expect(messageText(messages!)).toContain(
        'call the "VerifyPlanExecution" tool directly',
      )
    })
  })

  test('fully handles context-efficiency attachments in either build arm', () => {
    const messages = getGatedAttachmentMessages({
      type: 'context_efficiency',
    })

    expect(messages).not.toBeNull()
    if (feature('HISTORY_SNIP')) {
      expect(messageText(messages!)).toStartWith('<system-reminder>\n')
    } else {
      expect(messages).toEqual([])
    }
  })
})
