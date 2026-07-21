import type React from 'react'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import { FallbackToolUseErrorMessage } from '../../components/FallbackToolUseErrorMessage.js'
import { MessageResponse } from '../../components/MessageResponse.js'
import { ShellProgressMessage } from '../../components/shell/ShellProgressMessage.js'
import { Box, Text } from '../../ink.js'
import {
  BashToolResultMessage,
  type BashPresentationOutput,
  type BashResultMessageDependencies,
} from './BashToolResultMessage.js'

const MAX_COMMAND_DISPLAY_LINES = 2
const MAX_COMMAND_DISPLAY_CHARS = 160

export type BashPresentationInput = {
  command?: string
}

export type BashProgressData = {
  fullOutput?: string
  output?: string
  elapsedTimeSeconds?: number
  totalLines?: number
  totalBytes?: number
  timeoutMs?: number
  taskId?: string
}

export type BashPresentationProgressMessage = {
  data?: BashProgressData
}

export type BashUsePresentationDependencies = {
  extractBashCommentLabel(command: string): string | undefined
  getDisplayPath(path: string): string
  isFullscreenEnvEnabled(): boolean
  parseSedEditCommand(command: string): { filePath: string } | null
}

export type BashPresentationDependencies = BashUsePresentationDependencies &
  BashResultMessageDependencies

export function formatBackgroundHintShortcut(
  baseShortcut: string,
  terminal: string | undefined,
): string {
  return terminal === 'tmux' && baseShortcut === 'ctrl+b'
    ? 'ctrl+b ctrl+b (twice)'
    : baseShortcut
}

export function BackgroundHintView({
  shortcut,
}: {
  shortcut: string
}): React.ReactNode {
  return (
    <Box paddingLeft={5}>
      <Text dimColor>
        <KeyboardShortcutHint
          shortcut={shortcut}
          action="run in background"
          parens
        />
      </Text>
    </Box>
  )
}

export function renderToolUseMessage(
  input: BashPresentationInput,
  { verbose }: { verbose: boolean },
  dependencies: BashUsePresentationDependencies,
): React.ReactNode {
  const { command } = input
  if (!command) return null

  const sedInfo = dependencies.parseSedEditCommand(command)
  if (sedInfo) {
    return verbose
      ? sedInfo.filePath
      : dependencies.getDisplayPath(sedInfo.filePath)
  }

  if (!verbose) {
    const lines = command.split('\n')
    if (dependencies.isFullscreenEnvEnabled()) {
      const label = dependencies.extractBashCommentLabel(command)
      if (label) {
        return label.length > MAX_COMMAND_DISPLAY_CHARS
          ? `${label.slice(0, MAX_COMMAND_DISPLAY_CHARS)}…`
          : label
      }
    }

    const needsLineTruncation = lines.length > MAX_COMMAND_DISPLAY_LINES
    const needsCharTruncation = command.length > MAX_COMMAND_DISPLAY_CHARS
    if (needsLineTruncation || needsCharTruncation) {
      let truncated = command
      if (needsLineTruncation) {
        truncated = lines.slice(0, MAX_COMMAND_DISPLAY_LINES).join('\n')
      }
      if (truncated.length > MAX_COMMAND_DISPLAY_CHARS) {
        truncated = truncated.slice(0, MAX_COMMAND_DISPLAY_CHARS)
      }
      return <Text>{truncated.trim()}…</Text>
    }
  }

  return command
}

export function renderToolUseProgressMessage(
  progressMessagesForMessage: BashPresentationProgressMessage[],
  { verbose }: { verbose: boolean },
): React.ReactNode {
  const lastProgress = progressMessagesForMessage.at(-1)
  if (!lastProgress?.data) {
    return (
      <MessageResponse height={1}>
        <Text dimColor>Running…</Text>
      </MessageResponse>
    )
  }

  const data = lastProgress.data
  return (
    <ShellProgressMessage
      fullOutput={data.fullOutput}
      output={data.output}
      elapsedTimeSeconds={data.elapsedTimeSeconds}
      totalLines={data.totalLines}
      totalBytes={data.totalBytes}
      timeoutMs={data.timeoutMs}
      taskId={data.taskId}
      verbose={verbose}
    />
  )
}

export function renderToolUseQueuedMessage(): React.ReactNode {
  return (
    <MessageResponse height={1}>
      <Text dimColor>Waiting…</Text>
    </MessageResponse>
  )
}

export function renderToolResultMessage(
  content: BashPresentationOutput,
  progressMessagesForMessage: BashPresentationProgressMessage[],
  { verbose }: { verbose: boolean },
  dependencies: BashResultMessageDependencies,
): React.ReactNode {
  const timeoutMs = progressMessagesForMessage.at(-1)?.data?.timeoutMs
  return (
    <BashToolResultMessage
      content={content}
      verbose={verbose}
      timeoutMs={timeoutMs}
      dependencies={dependencies}
    />
  )
}

export function renderToolUseErrorMessage(
  result: unknown,
  { verbose }: { verbose: boolean },
): React.ReactNode {
  return (
    <FallbackToolUseErrorMessage result={result as never} verbose={verbose} />
  )
}

export type { BashPresentationOutput }
