import type { HookProgress } from '../../types/hooks.js'
import type {
  AttachmentMessage,
  ProgressMessage,
} from '../../types/message.js'
import type { PermissionResult } from '../../types/permissions.js'
import type { MessageUpdateLazy } from './toolExecutionMessages.js'

/** Incremental protocol emitted by the PreToolUse infrastructure adapter. */
export type PreToolUseResult =
  | {
      type: 'message'
      message: MessageUpdateLazy<
        AttachmentMessage | ProgressMessage<HookProgress>
      >
    }
  | { type: 'hookPermissionResult'; hookPermissionResult: PermissionResult }
  | { type: 'hookUpdatedInput'; updatedInput: Record<string, unknown> }
  | { type: 'preventContinuation'; shouldPreventContinuation: boolean }
  | { type: 'stopReason'; stopReason: string }
  | {
      type: 'additionalContext'
      message: MessageUpdateLazy<AttachmentMessage>
    }
  | { type: 'stop' }
