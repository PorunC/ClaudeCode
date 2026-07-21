import type { MemoryDreamStatus } from '../../application/memory/memoryFileSelector.js'
import { formatRelativeTimeAgo } from '../../utils/format.js'

export function formatMemoryDreamStatus(
  status: MemoryDreamStatus,
  formatRelativeTime: (date: Date) => string = formatRelativeTimeAgo,
): string {
  switch (status.kind) {
    case 'running':
      return 'running'
    case 'loading':
      return ''
    case 'never':
      return 'never'
    case 'last-ran':
      return `last ran ${formatRelativeTime(new Date(status.timestamp))}`
  }
}
