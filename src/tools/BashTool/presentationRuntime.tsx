import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import * as React from 'react'
import {
  BackgroundHintView,
  formatBackgroundHintShortcut,
  renderToolResultMessage as renderBashToolResultMessage,
  renderToolUseErrorMessage as renderBashToolUseErrorMessage,
  renderToolUseMessage as renderBashToolUseMessage,
  renderToolUseProgressMessage as renderBashToolUseProgressMessage,
  renderToolUseQueuedMessage as renderBashToolUseQueuedMessage,
  type BashProgressData,
} from '../../presentation/shell/BashToolResult.js'
import { useKeybinding } from '../../keybindings/useKeybinding.js'
import { useShortcutDisplay } from '../../keybindings/useShortcutDisplay.js'
import {
  useAppStateStore,
  useSetAppState,
} from '../../state/appStateHooks.js'
import type { Tool } from '../../Tool.js'
import { backgroundAll } from '../../tasks/LocalShellTask/LocalShellTask.js'
import type { ProgressMessage } from '../../types/message.js'
import { env } from '../../utils/env.js'
import { isEnvTruthy } from '../../utils/envUtils.js'
import { getDisplayPath } from '../../utils/file.js'
import { isFullscreenEnvEnabled } from '../../utils/fullscreen.js'
import { removeSandboxViolationTags } from '../../utils/sandbox/sandbox-ui-utils.js'
import type { ThemeName } from '../../utils/theme.js'
import type { BashToolInput } from './contract.js'
import { extractBashCommentLabel } from './commentLabel.js'
import { parseSedEditCommand } from './sedEditParser.js'
import type { Out } from './BashTool.js'

type BashRuntimeProgressMessage = ProgressMessage & {
  data?: BashProgressData
}

const usePresentationDependencies = {
  extractBashCommentLabel,
  getDisplayPath,
  isFullscreenEnvEnabled,
  parseSedEditCommand,
}

const resultMessageDependencies = {
  removeSandboxViolationTags,
}

export function BackgroundHint({
  onBackground,
}: {
  onBackground?: () => void
} = {}): React.ReactElement | null {
  const store = useAppStateStore()
  const setAppState = useSetAppState()
  const handleBackground = React.useCallback(() => {
    backgroundAll(() => store.getState(), setAppState)
    onBackground?.()
  }, [store, setAppState, onBackground])

  useKeybinding('task:background', handleBackground, { context: 'Task' })
  const baseShortcut = useShortcutDisplay(
    'task:background',
    'Task',
    'ctrl+b',
  )
  const shortcut = formatBackgroundHintShortcut(baseShortcut, env.terminal)

  if (isEnvTruthy(process.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS)) {
    return null
  }
  return <BackgroundHintView shortcut={shortcut} />
}

export function renderToolUseMessage(
  input: Partial<BashToolInput>,
  { verbose, theme: _theme }: { verbose: boolean; theme: ThemeName },
): React.ReactNode {
  return renderBashToolUseMessage(
    input,
    { verbose },
    usePresentationDependencies,
  )
}

export function renderToolUseProgressMessage(
  progressMessagesForMessage: BashRuntimeProgressMessage[],
  {
    verbose,
    tools: _tools,
    terminalSize: _terminalSize,
    inProgressToolCallCount: _inProgressToolCallCount,
  }: {
    tools: Tool[]
    verbose: boolean
    terminalSize?: { columns: number; rows: number }
    inProgressToolCallCount?: number
  },
): React.ReactNode {
  return renderBashToolUseProgressMessage(progressMessagesForMessage, {
    verbose,
  })
}

export function renderToolUseQueuedMessage(): React.ReactNode {
  return renderBashToolUseQueuedMessage()
}

export function renderToolResultMessage(
  content: Out,
  progressMessagesForMessage: BashRuntimeProgressMessage[],
  {
    verbose,
    theme: _theme,
    tools: _tools,
    style: _style,
  }: {
    verbose: boolean
    theme: ThemeName
    tools: Tool[]
    style?: 'condensed'
  },
): React.ReactNode {
  return renderBashToolResultMessage(
    content,
    progressMessagesForMessage,
    { verbose },
    resultMessageDependencies,
  )
}

export function renderToolUseErrorMessage(
  result: ToolResultBlockParam['content'],
  {
    verbose,
    progressMessagesForMessage: _progressMessagesForMessage,
    tools: _tools,
  }: {
    verbose: boolean
    progressMessagesForMessage: BashRuntimeProgressMessage[]
    tools: Tool[]
  },
): React.ReactNode {
  return renderBashToolUseErrorMessage(result, { verbose })
}
