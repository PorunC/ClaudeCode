import type {
  SerializedMessage,
  TranscriptMessage,
} from '../../types/logs.js'

/** Remove chain-only fields when projecting transcript entries for consumers. */
export function serializeTranscriptMessages(
  transcript: readonly TranscriptMessage[],
): SerializedMessage[] {
  return transcript.map(message => {
    const { isSidechain, parentUuid, ...serializedMessage } = message
    return serializedMessage
  })
}
