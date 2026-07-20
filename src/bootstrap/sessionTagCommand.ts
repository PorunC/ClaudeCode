import { createSessionTagUseCase } from '../application/session/toggleSessionTag.js'
import {
  getStoredSessionTag,
  persistSessionTag,
} from '../infrastructure/session/sessionMetadataCommands.js'
import { logEvent } from '../services/analytics/index.js'
import { recursivelySanitizeUnicode } from '../utils/sanitization.js'
import { getSessionId } from './state.js'

/** Production binding for the feature-gated session tag command. */
export const sessionTagUseCase = createSessionTagUseCase({
  normalizeTag: recursivelySanitizeUnicode,
  getSessionId,
  getCurrentTag: getStoredSessionTag,
  persistTag: persistSessionTag,
  trackTagAdded: isReplacing =>
    logEvent('tengu_tag_command_add', { is_replacing: isReplacing }),
  trackRemovalPrompted: () =>
    logEvent('tengu_tag_command_remove_prompt', {}),
  trackRemovalConfirmed: () =>
    logEvent('tengu_tag_command_remove_confirmed', {}),
  trackRemovalCancelled: () =>
    logEvent('tengu_tag_command_remove_cancelled', {}),
})
