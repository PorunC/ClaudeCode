import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { AgentTool } from './AgentTool.js'

test('AgentTool preserves its protocol wrapper around Domain result content', () => {
  expect(
    AgentTool.mapToolResultToToolResultBlockParam(
      {
        status: 'async_launched',
        agentId: 'agent-1',
        description: 'Review changes',
        prompt: 'Review the current changes',
        outputFile: '/tmp/agent-1.txt',
      },
      'tool-use-1',
    ),
  ).toEqual({
    tool_use_id: 'tool-use-1',
    type: 'tool_result',
    content: [
      {
        type: 'text',
        text: `Async agent launched successfully.
agentId: agent-1 (internal ID - do not mention to user. Use SendMessage with to: 'agent-1' to continue this agent.)
The agent is working in the background. You will be notified automatically when it completes.
Briefly tell the user what you launched and end your response. Do not generate any other text — agent results will arrive in a subsequent message.`,
      },
    ],
  })
})

test('Agent result rules stay isolated from runtime and SDK dependencies', () => {
  const domain = readFileSync(
    new URL(
      '../../domain/agents/agentToolResultContent.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(domain).not.toMatch(/^import\s/m)
  expect(domain).not.toContain('@anthropic-ai/sdk')
  expect(domain).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(implementation).toContain(
    "from '../../domain/agents/agentToolResultContent.js'",
  )
  expect(implementation).toContain(
    'content: buildAgentToolResultContent(internalData, {',
  )
  expect(implementation).not.toContain('Spawned successfully.')
  expect(implementation).not.toContain('Unexpected agent tool result status:')
})
