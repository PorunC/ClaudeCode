import figures from 'figures'
import * as React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDebounceCallback } from 'usehooks-ts'
import type { WorkspaceDirectoryUseCase } from '../../application/permissions/workspaceDirectory.js'
import TextInput from '../../components/TextInput.js'
import { ConfigurableShortcutHint } from '../../components/ConfigurableShortcutHint.js'
import { Select } from '../../components/CustomSelect/select.js'
import { Byline } from '../../components/design-system/Byline.js'
import { Dialog } from '../../components/design-system/Dialog.js'
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js'
import {
  PromptInputFooterSuggestions,
  type SuggestionItem,
} from '../../components/PromptInput/PromptInputFooterSuggestions.js'
import type { AddDirectoryResult } from '../../domain/permissions/workspaceDirectory.js'
import type { KeyboardEvent } from '../../ink/events/keyboard-event.js'
import { Box, Text } from '../../ink.js'
import { useKeybinding } from '../../keybindings/useKeybinding.js'
import type { ToolPermissionContext } from '../../Tool.js'
import { formatAddDirectoryResult } from './workspaceDirectoryMessages.js'

export type AddWorkspaceDirectoryProps = {
  onAddDirectory: (path: string, remember?: boolean) => void
  onCancel: () => void
  permissionContext: ToolPermissionContext
  directoryPath?: string
  workspaceDirectory: Pick<
    WorkspaceDirectoryUseCase<ToolPermissionContext>,
    'complete' | 'validate'
  >
}

type RememberDirectoryOption = 'yes-session' | 'yes-remember' | 'no'

const REMEMBER_DIRECTORY_OPTIONS: Array<{
  value: RememberDirectoryOption
  label: string
}> = [
  { value: 'yes-session', label: 'Yes, for this session' },
  { value: 'yes-remember', label: 'Yes, and remember this directory' },
  { value: 'no', label: 'No' },
]

function PermissionDescription(): React.ReactNode {
  return (
    <Text dimColor>
      Claude Code will be able to read files in this directory and make edits
      when auto-accept edits is on.
    </Text>
  )
}

function DirectoryDisplay({ path }: { path: string }): React.ReactNode {
  return (
    <Box flexDirection="column" paddingX={2} gap={1}>
      <Text color="permission">{path}</Text>
      <PermissionDescription />
    </Box>
  )
}

function DirectoryInput({
  value,
  onChange,
  onSubmit,
  error,
  suggestions,
  selectedSuggestion,
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  error: string | null
  suggestions: SuggestionItem[]
  selectedSuggestion: number
}): React.ReactNode {
  return (
    <Box flexDirection="column">
      <Text>Enter the path to the directory:</Text>
      <Box
        borderDimColor
        borderStyle="round"
        marginY={1}
        paddingLeft={1}
      >
        <TextInput
          showCursor
          placeholder={`Directory path${figures.ellipsis}`}
          value={value}
          onChange={onChange}
          onSubmit={onSubmit}
          columns={80}
          cursorOffset={value.length}
          onChangeCursorOffset={() => {}}
        />
      </Box>
      {suggestions.length > 0 && (
        <Box marginBottom={1}>
          <PromptInputFooterSuggestions
            suggestions={suggestions}
            selectedSuggestion={selectedSuggestion}
          />
        </Box>
      )}
      {error && <Text color="error">{error}</Text>}
    </Box>
  )
}

export function AddWorkspaceDirectory({
  onAddDirectory,
  onCancel,
  permissionContext,
  directoryPath,
  workspaceDirectory,
}: AddWorkspaceDirectoryProps): React.ReactNode {
  const [directoryInput, setDirectoryInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([])
  const [selectedSuggestion, setSelectedSuggestion] = useState(0)
  const options = useMemo(() => REMEMBER_DIRECTORY_OPTIONS, [])

  const fetchSuggestions = useCallback(
    async (path: string) => {
      if (!path) {
        setSuggestions([])
        setSelectedSuggestion(0)
        return
      }
      const completions = await workspaceDirectory.complete(path)
      setSuggestions(completions)
      setSelectedSuggestion(0)
    },
    [workspaceDirectory],
  )
  const debouncedFetchSuggestions = useDebounceCallback(fetchSuggestions, 100)

  useEffect(() => {
    void debouncedFetchSuggestions(directoryInput)
  }, [directoryInput, debouncedFetchSuggestions])

  const applySuggestion = useCallback((suggestion: SuggestionItem) => {
    setDirectoryInput(suggestion.id + '/')
    setError(null)
  }, [])

  const handleSubmit = useCallback(
    async (newPath: string) => {
      const result: AddDirectoryResult = await workspaceDirectory.validate(
        newPath,
        permissionContext,
      )
      if (result.resultType === 'success') {
        onAddDirectory(result.absolutePath, false)
      } else {
        setError(formatAddDirectoryResult(result))
      }
    },
    [onAddDirectory, permissionContext, workspaceDirectory],
  )

  useKeybinding('confirm:no', onCancel, { context: 'Settings' })

  const handleKeyDown = (event: KeyboardEvent) => {
    if (suggestions.length === 0) return
    if (event.key === 'tab') {
      event.preventDefault()
      const suggestion = suggestions[selectedSuggestion]
      if (suggestion) applySuggestion(suggestion)
      return
    }
    if (event.key === 'return') {
      event.preventDefault()
      const suggestion = suggestions[selectedSuggestion]
      if (suggestion) void handleSubmit(suggestion.id + '/')
      return
    }
    if (event.key === 'up' || (event.ctrl && event.key === 'p')) {
      event.preventDefault()
      setSelectedSuggestion(previous =>
        previous <= 0 ? suggestions.length - 1 : previous - 1,
      )
      return
    }
    if (event.key === 'down' || (event.ctrl && event.key === 'n')) {
      event.preventDefault()
      setSelectedSuggestion(previous =>
        previous >= suggestions.length - 1 ? 0 : previous + 1,
      )
    }
  }

  const handleSelect = (value: string) => {
    if (!directoryPath) return
    switch (value as RememberDirectoryOption) {
      case 'yes-session':
        onAddDirectory(directoryPath, false)
        return
      case 'yes-remember':
        onAddDirectory(directoryPath, true)
        return
      case 'no':
        onCancel()
    }
  }

  const inputGuide = directoryPath
    ? undefined
    : (exitState: { pending: boolean; keyName: string }) =>
        exitState.pending ? (
          <Text>Press {exitState.keyName} again to exit</Text>
        ) : (
          <Byline>
            <KeyboardShortcutHint shortcut="Tab" action="complete" />
            <KeyboardShortcutHint shortcut="Enter" action="add" />
            <ConfigurableShortcutHint
              action="confirm:no"
              context="Settings"
              fallback="Esc"
              description="cancel"
            />
          </Byline>
        )

  return (
    <Box
      flexDirection="column"
      tabIndex={0}
      autoFocus
      onKeyDown={handleKeyDown}
    >
      <Dialog
        title="Add directory to workspace"
        onCancel={onCancel}
        color="permission"
        isCancelActive={false}
        inputGuide={inputGuide}
      >
        {directoryPath ? (
          <Box flexDirection="column" gap={1}>
            <DirectoryDisplay path={directoryPath} />
            <Select
              options={options}
              onChange={handleSelect}
              onCancel={() => handleSelect('no')}
            />
          </Box>
        ) : (
          <Box flexDirection="column" gap={1} marginX={2}>
            <PermissionDescription />
            <DirectoryInput
              value={directoryInput}
              onChange={setDirectoryInput}
              onSubmit={value => {
                void handleSubmit(value)
              }}
              error={error}
              suggestions={suggestions}
              selectedSuggestion={selectedSuggestion}
            />
          </Box>
        )}
      </Dialog>
    </Box>
  )
}
