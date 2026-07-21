import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type React from 'react'
import type { z } from 'zod/v4'
import type { Command } from '../../commands.js'
import {
  renderToolResultMessage as renderSkillToolResultMessage,
  renderToolUseErrorMessage as renderSkillToolUseErrorMessage,
  renderToolUseMessage as renderSkillToolUseMessage,
  renderToolUseProgressMessage as renderSkillToolUseProgressMessage,
  renderToolUseRejectedMessage as renderSkillToolUseRejectedMessage,
  type SkillPresentationProgressMessage,
} from '../../presentation/skills/SkillToolResult.js'
import type { Tools } from '../../Tool.js'
import type { ProgressMessage } from '../../types/message.js'
import { plural } from '../../utils/stringUtils.js'
import type {
  inputSchema,
  Output,
  Progress,
} from './SkillTool.js'

type Input = z.infer<ReturnType<typeof inputSchema>>
type SkillRuntimeProgressMessage = ProgressMessage &
  SkillPresentationProgressMessage & { data: Progress }

const presentationDependencies = { plural }

export function renderToolResultMessage(output: Output): React.ReactNode {
  return renderSkillToolResultMessage(output, presentationDependencies)
}

export function renderToolUseMessage(
  input: Partial<Input>,
  { commands }: { commands?: Command[] },
): React.ReactNode {
  return renderSkillToolUseMessage(input, { commands })
}

export function renderToolUseProgressMessage(
  progressMessages: SkillRuntimeProgressMessage[],
  { tools, verbose }: { tools: Tools; verbose: boolean },
): React.ReactNode {
  return renderSkillToolUseProgressMessage(
    progressMessages,
    { tools, verbose },
    presentationDependencies,
  )
}

export function renderToolUseRejectedMessage(
  input: Input,
  {
    progressMessagesForMessage,
    tools,
    verbose,
  }: {
    progressMessagesForMessage: SkillRuntimeProgressMessage[]
    tools: Tools
    verbose: boolean
  },
): React.ReactNode {
  return renderSkillToolUseRejectedMessage(
    input,
    { progressMessagesForMessage, tools, verbose },
    presentationDependencies,
  )
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  {
    progressMessagesForMessage,
    tools,
    verbose,
  }: {
    progressMessagesForMessage: SkillRuntimeProgressMessage[]
    tools: Tools
    verbose: boolean
  },
): React.ReactNode {
  return renderSkillToolUseErrorMessage(
    result,
    { progressMessagesForMessage, tools, verbose },
    presentationDependencies,
  )
}
