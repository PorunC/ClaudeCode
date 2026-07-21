import type React from 'react'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import { MessageResponse } from '../../components/MessageResponse.js'
import { OutputLine } from '../../components/shell/OutputLine.js'
import { ShellTimeDisplay } from '../../components/shell/ShellTimeDisplay.js'
import { Box, Text } from '../../ink.js'

export type BashPresentationOutput = {
  stdout?: string
  stderr?: string
  interrupted?: boolean
  isImage?: boolean
  returnCodeInterpretation?: string
  noOutputExpected?: boolean
  backgroundTaskId?: string
  backgroundedByUser?: boolean
  assistantAutoBackgrounded?: boolean
  dangerouslyDisableSandbox?: boolean
  rawOutputPath?: string
  persistedOutputPath?: string
  persistedOutputSize?: number
  structuredContent?: unknown[]
}

export type BashResultMessageDependencies = {
  removeSandboxViolationTags(text: string): string
}

export type BashToolResultMessageProps = {
  content: BashPresentationOutput
  verbose: boolean
  timeoutMs?: number
  dependencies: BashResultMessageDependencies
}

const SHELL_CWD_RESET_PATTERN = /(?:^|\n)(Shell cwd was reset to .+)$/

function extractSandboxViolations(
  stderr: string,
  dependencies: BashResultMessageDependencies,
): string {
  if (!stderr.match(/<sandbox_violations>([\s\S]*?)<\/sandbox_violations>/)) {
    return stderr
  }
  return dependencies.removeSandboxViolationTags(stderr).trim()
}

function extractCwdResetWarning(stderr: string): {
  cleanedStderr: string
  cwdResetWarning: string | null
} {
  const match = stderr.match(SHELL_CWD_RESET_PATTERN)
  if (!match) {
    return { cleanedStderr: stderr, cwdResetWarning: null }
  }
  return {
    cleanedStderr: stderr.replace(SHELL_CWD_RESET_PATTERN, '').trim(),
    cwdResetWarning: match[1] ?? null,
  }
}

export function BashToolResultMessage({
  content,
  verbose,
  timeoutMs,
  dependencies,
}: BashToolResultMessageProps): React.ReactNode {
  const {
    stdout = '',
    stderr: stderrWithViolations = '',
    isImage,
    returnCodeInterpretation,
    noOutputExpected,
    backgroundTaskId,
  } = content
  const stderrWithoutViolations = extractSandboxViolations(
    stderrWithViolations,
    dependencies,
  )
  const { cleanedStderr: stderr, cwdResetWarning } =
    extractCwdResetWarning(stderrWithoutViolations)

  if (isImage) {
    return (
      <MessageResponse height={1}>
        <Text dimColor>[Image data detected and sent to Claude]</Text>
      </MessageResponse>
    )
  }

  return (
    <Box flexDirection="column">
      {stdout !== '' ? <OutputLine content={stdout} verbose={verbose} /> : null}
      {stderr.trim() !== '' ? (
        <OutputLine content={stderr} verbose={verbose} isError />
      ) : null}
      {cwdResetWarning ? (
        <MessageResponse>
          <Text dimColor>{cwdResetWarning}</Text>
        </MessageResponse>
      ) : null}
      {stdout === '' && stderr.trim() === '' && !cwdResetWarning ? (
        <MessageResponse height={1}>
          <Text dimColor>
            {backgroundTaskId ? (
              <>
                Running in the background{' '}
                <KeyboardShortcutHint
                  shortcut="↓"
                  action="manage"
                  parens
                />
              </>
            ) : (
              returnCodeInterpretation ||
              (noOutputExpected ? 'Done' : '(No output)')
            )}
          </Text>
        </MessageResponse>
      ) : null}
      {timeoutMs ? (
        <MessageResponse>
          <ShellTimeDisplay timeoutMs={timeoutMs} />
        </MessageResponse>
      ) : null}
    </Box>
  )
}

export default BashToolResultMessage
