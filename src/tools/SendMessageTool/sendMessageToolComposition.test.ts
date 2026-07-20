import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { CanUseToolFn } from '../../hooks/useCanUseTool.js'
import type { ToolUseContext } from '../../Tool.js'
import { getComposedSendMessageTool } from '../../tools.js'
import { isAgentSwarmsEnabled } from '../../utils/agentSwarmsEnabled.js'
import type { ResumeAgentParams } from '../AgentTool/resumeAgentCore.js'
import * as resumeFacade from '../AgentTool/resumeAgent.js'
import * as resumeCore from '../AgentTool/resumeAgentCore.js'
import * as sendMessageFacade from './SendMessageTool.js'
import { createSendMessageTool } from './SendMessageToolCore.js'

test('SendMessage facade and registry share the composed singleton', () => {
  expect(sendMessageFacade.SendMessageTool).toBe(getComposedSendMessageTool())
  expect(sendMessageFacade.SendMessageTool.isEnabled()).toBe(
    isAgentSwarmsEnabled(),
  )
  expect(createSendMessageTool.length).toBe(1)
})

test('SendMessage injects background resume for stopped local agents', async () => {
  const canUseTool = (async () => ({
    behavior: 'deny' as const,
  })) as CanUseToolFn
  let received: ResumeAgentParams | undefined
  const tool = createSendMessageTool({
    async resumeAgentBackground(params) {
      received = params
      return {
        agentId: params.agentId,
        description: 'worker',
        outputFile: '/tmp/agent-1.output',
      }
    },
  })
  const appState = {
    agentNameRegistry: new Map([['worker', 'agent-1']]),
    tasks: {
      'agent-1': {
        type: 'local_agent',
        agentType: 'worker',
        status: 'completed',
      },
    },
  }
  const context = {
    getAppState: () => appState,
  } as unknown as ToolUseContext

  const result = await tool.call(
    { to: 'worker', summary: 'Continue worker', message: 'continue' },
    context,
    canUseTool,
    { requestId: 'request-1' } as never,
  )

  expect(received).toMatchObject({
    agentId: 'agent-1',
    prompt: 'continue',
    toolUseContext: context,
    canUseTool,
    invokingRequestId: 'request-1',
  })
  expect(result).toEqual({
    data: {
      success: true,
      message:
        'Agent "worker" was stopped (completed); resumed it in the background with your message. You\'ll be notified when it finishes. Output: /tmp/agent-1.output',
    },
  })
})

test('tool and resume composition keep compatibility outside their cores', () => {
  expect(resumeFacade.resumeAgentBackground.length).toBe(1)
  expect(resumeCore.resumeAgentBackground.length).toBe(2)

  const sendCoreSource = readFileSync(
    new URL('./SendMessageToolCore.ts', import.meta.url),
    'utf8',
  )
  const resumeCoreSource = readFileSync(
    new URL('../AgentTool/resumeAgentCore.ts', import.meta.url),
    'utf8',
  )
  const registrySource = readFileSync(
    new URL('../../tools.ts', import.meta.url),
    'utf8',
  )
  const sendFacadeSource = readFileSync(
    new URL('./SendMessageTool.ts', import.meta.url),
    'utf8',
  )
  const replSource = readFileSync(
    new URL('../../screens/REPL.tsx', import.meta.url),
    'utf8',
  )

  expect(sendCoreSource).not.toContain("from '../../tools.js'")
  expect(sendCoreSource).not.toContain("from '../AgentTool/resumeAgent.js'")
  expect(resumeCoreSource).not.toContain("from '../../tools.js'")
  expect(registrySource).toContain(
    './tools/SendMessageTool/SendMessageToolCore.js',
  )
  expect(registrySource).toContain('./tools/AgentTool/resumeAgentCore.js')
  expect(registrySource).toContain(
    'resumeAgentBackground(params, { assembleToolPool })',
  )
  expect(sendFacadeSource).toContain('getComposedSendMessageTool()')
  expect(replSource).toContain('/AgentTool/resumeAgentCore.js')
  expect(replSource).toContain('}, { assembleToolPool }).catch')
})
