import type { Key, ReactNode } from 'react'
import type { Tools } from '../../Tool.js'
import type { MessageLookups } from '../../presentation/messages/messageLookups.js'
import type { Message } from '../../types/message.js'
import type { AgentToolProgress, ShellProgress } from '../../types/tools.js'
import type { AgentToolResult } from './agentToolUtils.js'

export type AgentToolPresentationInput = {
  description: string
  prompt: string
  subagent_type?: string
  model?: 'sonnet' | 'opus' | 'haiku'
  run_in_background?: boolean
  name?: string
  team_name?: string
}

export type AgentToolInputParser = (input: unknown) =>
  | { success: true; data: AgentToolPresentationInput }
  | { success: false }

export type CompletedAgentToolOutput = AgentToolResult & {
  status: 'completed'
  prompt: string
}

export type AsyncAgentToolOutput = {
  status: 'async_launched'
  agentId: string
  description: string
  prompt: string
  outputFile: string
  canReadOutputFile?: boolean
}

export type AgentToolOutput =
  | CompletedAgentToolOutput
  | AsyncAgentToolOutput

export type RemoteLaunchedOutput = {
  status: 'remote_launched'
  taskId: string
  sessionUrl: string
  description: string
  prompt: string
  outputFile: string
}

export type Progress = AgentToolProgress | ShellProgress

export type AgentMessageRenderRequest = {
  key?: Key
  message: Message
  lookups: MessageLookups
  tools: Tools
  verbose: boolean
  inProgressToolUseIDs: Set<string>
  style?: 'condensed'
}

/** Render a nested agent message through the Presentation host. */
export type AgentMessageRenderer = (
  request: AgentMessageRenderRequest,
) => ReactNode
