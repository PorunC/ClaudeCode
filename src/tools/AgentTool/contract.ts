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
