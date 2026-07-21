import { describe, expect, test } from 'bun:test'
import {
  buildAgentToolResultContent,
  type AgentToolResultContentDependencies,
} from './agentToolResultContent.js'

const dependencies: AgentToolResultContentDependencies = {
  fileReadToolName: 'Read',
  bashToolName: 'Bash',
  isOneShotBuiltinAgentType: agentType => agentType === 'Explore',
}

function text(text: string) {
  return [{ type: 'text' as const, text }]
}

describe('Agent tool result content rules', () => {
  test('preserves teammate and remote launch messages', () => {
    expect(
      buildAgentToolResultContent(
        {
          status: 'teammate_spawned',
          teammate_id: 'teammate-1',
          name: 'reviewer',
          team_name: 'platform',
        },
        dependencies,
      ),
    ).toEqual(
      text(`Spawned successfully.
agent_id: teammate-1
name: reviewer
team_name: platform
The agent is now running and will receive instructions via mailbox.`),
    )

    expect(
      buildAgentToolResultContent(
        {
          status: 'remote_launched',
          taskId: 'remote-1',
          sessionUrl: 'https://example.test/session',
          outputFile: '/tmp/remote-1.txt',
        },
        dependencies,
      ),
    ).toEqual(
      text(`Remote agent launched in CCR.
taskId: remote-1
session_url: https://example.test/session
output_file: /tmp/remote-1.txt
The agent is running remotely. You will be notified automatically when it completes.
Briefly tell the user what you launched and end your response.`),
    )
  })

  test('uses injected tool names for readable async output', () => {
    expect(
      buildAgentToolResultContent(
        {
          status: 'async_launched',
          agentId: 'agent-1',
          outputFile: '/tmp/agent-1.txt',
          canReadOutputFile: true,
        },
        dependencies,
      ),
    ).toEqual(
      text(`Async agent launched successfully.
agentId: agent-1 (internal ID - do not mention to user. Use SendMessage with to: 'agent-1' to continue this agent.)
The agent is working in the background. You will be notified automatically when it completes.
Do not duplicate this agent's work — avoid working with the same files or topics it is using. Work on non-overlapping tasks, or briefly tell the user what you launched and end your response.
output_file: /tmp/agent-1.txt
If asked, you can check progress before completion by using Read or Bash tail on the output file.`),
    )

    expect(
      buildAgentToolResultContent(
        {
          status: 'async_launched',
          agentId: 'agent-2',
          outputFile: '/tmp/agent-2.txt',
        },
        dependencies,
      ),
    ).toEqual(
      text(`Async agent launched successfully.
agentId: agent-2 (internal ID - do not mention to user. Use SendMessage with to: 'agent-2' to continue this agent.)
The agent is working in the background. You will be notified automatically when it completes.
Briefly tell the user what you launched and end your response. Do not generate any other text — agent results will arrive in a subsequent message.`),
    )
  })

  test('adds completion usage metadata and preserves worktree information', () => {
    const result = {
      status: 'completed' as const,
      agentId: 'agent-3',
      content: text('completed'),
      totalToolUseCount: 4,
      totalDurationMs: 1250,
      totalTokens: 900,
    }

    expect(buildAgentToolResultContent(result, dependencies)).toEqual([
      ...text('completed'),
      {
        type: 'text',
        text: `agentId: agent-3 (use SendMessage with to: 'agent-3' to continue this agent)
<usage>total_tokens: 900
tool_uses: 4
duration_ms: 1250</usage>`,
      },
    ])

    expect(
      buildAgentToolResultContent(
        {
          ...result,
          worktreePath: '/tmp/worktree',
          worktreeBranch: 'agent-3',
        },
        dependencies,
      ),
    ).toEqual([
      ...text('completed'),
      {
        type: 'text',
        text: `agentId: agent-3 (use SendMessage with to: 'agent-3' to continue this agent)
worktreePath: /tmp/worktree
worktreeBranch: agent-3
<usage>total_tokens: 900
tool_uses: 4
duration_ms: 1250</usage>`,
      },
    ])
  })

  test('marks empty completion output and suppresses one-shot trailers', () => {
    const empty = {
      status: 'completed' as const,
      agentId: 'agent-4',
      content: [],
      totalToolUseCount: 0,
      totalDurationMs: 1,
      totalTokens: 0,
    }

    expect(buildAgentToolResultContent(empty, dependencies)).toEqual([
      ...text('(Subagent completed but returned no output.)'),
      {
        type: 'text',
        text: `agentId: agent-4 (use SendMessage with to: 'agent-4' to continue this agent)
<usage>total_tokens: 0
tool_uses: 0
duration_ms: 1</usage>`,
      },
    ])

    expect(
      buildAgentToolResultContent(
        { ...empty, agentType: 'Explore' },
        dependencies,
      ),
    ).toEqual(text('(Subagent completed but returned no output.)'))
  })

  test('retains the defensive error for an unknown status', () => {
    expect(() =>
      buildAgentToolResultContent(
        { status: 'unknown' } as never,
        dependencies,
      ),
    ).toThrow('Unexpected agent tool result status: unknown')
  })
})
