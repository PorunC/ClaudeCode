import chalk from 'chalk'
import figures from 'figures'
import React, { useEffect } from 'react'
import type { WorkspaceDirectoryUseCase } from '../../application/permissions/workspaceDirectory.js'
import { MessageResponse } from '../../components/MessageResponse.js'
import { Box, Text } from '../../ink.js'
import type { ToolPermissionContext } from '../../Tool.js'
import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'
import { AddWorkspaceDirectory } from '../permissions/AddWorkspaceDirectory.js'
import { formatAddDirectoryResult } from '../permissions/workspaceDirectoryMessages.js'

function AddDirError({
  message,
  args,
  onDone,
}: {
  message: string
  args: string
  onDone: () => void
}): React.ReactNode {
  useEffect(() => {
    const timer = setTimeout(onDone, 0)
    return () => clearTimeout(timer)
  }, [onDone])

  return (
    <Box flexDirection="column">
      <Text dimColor>
        {figures.pointer} /add-dir {args}
      </Text>
      <MessageResponse>
        <Text>{message}</Text>
      </MessageResponse>
    </Box>
  )
}

export function formatAddedWorkspaceDirectory(
  path: string,
  remember: boolean,
  persistenceError?: unknown,
): string {
  let message: string
  if (remember && persistenceError !== undefined) {
    message = `Added ${chalk.bold(path)} as a working directory. Failed to save to local settings: ${persistenceError instanceof Error ? persistenceError.message : 'Unknown error'}`
  } else if (remember) {
    message = `Added ${chalk.bold(path)} as a working directory and saved to local settings`
  } else {
    message = `Added ${chalk.bold(path)} as a working directory for this session`
  }
  return `${message} ${chalk.dim('· /permissions to manage')}`
}

/** Parse `/add-dir`, invoke workspace use cases, and format terminal output. */
export async function runAddDirCommand(
  workspaceDirectory: WorkspaceDirectoryUseCase<ToolPermissionContext>,
  onDone: LocalJSXCommandOnDone,
  context: LocalJSXCommandContext,
  args?: string,
): Promise<React.ReactNode> {
  const directoryPath = (args ?? '').trim()
  const appState = context.getAppState()

  const handleAddDirectory = async (path: string, remember = false) => {
    const result = workspaceDirectory.add(
      { path, remember },
      {
        getPermissionContext: () =>
          context.getAppState().toolPermissionContext,
        setPermissionContext: toolPermissionContext => {
          context.setAppState(previous => ({
            ...previous,
            toolPermissionContext,
          }))
        },
      },
    )
    onDone(
      formatAddedWorkspaceDirectory(
        path,
        remember,
        result.kind === 'persistence-failed' ? result.error : undefined,
      ),
    )
  }

  if (!directoryPath) {
    return (
      <AddWorkspaceDirectory
        workspaceDirectory={workspaceDirectory}
        permissionContext={appState.toolPermissionContext}
        onAddDirectory={handleAddDirectory}
        onCancel={() => {
          onDone('Did not add a working directory.')
        }}
      />
    )
  }

  const result = await workspaceDirectory.validate(
    directoryPath,
    appState.toolPermissionContext,
  )
  if (result.resultType !== 'success') {
    const message = formatAddDirectoryResult(result)
    return (
      <AddDirError
        message={message}
        args={args ?? ''}
        onDone={() => onDone(message)}
      />
    )
  }

  return (
    <AddWorkspaceDirectory
      workspaceDirectory={workspaceDirectory}
      directoryPath={result.absolutePath}
      permissionContext={appState.toolPermissionContext}
      onAddDirectory={handleAddDirectory}
      onCancel={() => {
        onDone(
          `Did not add ${chalk.bold(result.absolutePath)} as a working directory.`,
        )
      }}
    />
  )
}
