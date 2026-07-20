import { createHookOutputProcessor } from '../application/hooks/processHookOutput.js'
import { createAttachmentMessage } from '../infrastructure/messages/createAttachmentMessage.js'
import { jsonStringify } from '../utils/slowOperations.js'

export const processHookJSONOutput = createHookOutputProcessor({
  stringifyPrettyJson: value => jsonStringify(value, null, 2),
  createMessage: request =>
    request.kind === 'blocking'
      ? createAttachmentMessage({
          type: 'hook_blocking_error',
          hookName: request.hookName,
          toolUseID: request.toolUseID,
          hookEvent: request.hookEvent,
          blockingError: request.blockingError,
        })
      : createAttachmentMessage({
          type: 'hook_success',
          hookName: request.hookName,
          toolUseID: request.toolUseID,
          hookEvent: request.hookEvent,
          // Context travels through hook_additional_context. Empty content
          // suppresses the otherwise-trivial hook success reminder.
          content: '',
          stdout: request.stdout,
          stderr: request.stderr,
          exitCode: request.exitCode,
          command: request.command,
          durationMs: request.durationMs,
        }),
})
