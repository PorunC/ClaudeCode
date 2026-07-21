import * as React from 'react'
import { getMemoryUpdateDisplayPath } from '../../bootstrap/memoryUpdateNotification.js'
import {
  MemoryUpdateNotification as MemoryUpdateNotificationView,
  type MemoryUpdateNotificationProps,
} from '../../presentation/memory/MemoryUpdateNotification.js'

export type { MemoryUpdateNotificationProps } from '../../presentation/memory/MemoryUpdateNotification.js'
export { getMemoryUpdateDisplayPath as getRelativeMemoryPath } from '../../bootstrap/memoryUpdateNotification.js'

/** Compatibility composition wrapper for the restored notification path. */
export function MemoryUpdateNotification(
  props: MemoryUpdateNotificationProps,
): React.ReactNode {
  return (
    <MemoryUpdateNotificationView
      {...props}
      getDisplayPath={getMemoryUpdateDisplayPath}
    />
  )
}
