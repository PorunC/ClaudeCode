import * as React from 'react'
import { Box, Text } from '../../ink.js'

export type MemoryUpdateNotificationProps = Readonly<{
  memoryPath: string
}>

export type MemoryUpdateNotificationRuntime = Readonly<{
  getDisplayPath(path: string): string
}>

export function MemoryUpdateNotification({
  memoryPath,
  getDisplayPath,
}: MemoryUpdateNotificationProps &
  MemoryUpdateNotificationRuntime): React.ReactNode {
  const displayPath = getDisplayPath(memoryPath)

  return (
    <Box flexDirection="column" flexGrow={1}>
      <Text color="text">
        Memory updated in {displayPath} · /memory to edit
      </Text>
    </Box>
  )
}
