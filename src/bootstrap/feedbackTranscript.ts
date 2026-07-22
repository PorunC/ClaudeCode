import { loadRawTranscriptForSharing } from '../infrastructure/session/transcriptShareFile.js'
import { logForDebugging } from '../utils/debug.js'

/** Compose the bounded transcript reader used by the bug-report dialog. */
export async function loadFeedbackRawTranscript(): Promise<string | null> {
  const transcript = await loadRawTranscriptForSharing({
    logWarning: message => logForDebugging(message, { level: 'warn' }),
  })
  return transcript ?? null
}
