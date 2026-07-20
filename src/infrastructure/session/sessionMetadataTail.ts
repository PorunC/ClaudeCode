import type { SessionMetadataState } from '../../domain/session/sessionMetadataState.js'

export type SessionMetadataTailPatch = Partial<
  Pick<SessionMetadataState, 'customTitle' | 'tag'>
>

export type SessionMetadataTailDependencies = {
  extractStringField(line: string, key: string): string | undefined
}

/** Parse SDK-mutable metadata from the bounded JSONL tail window. */
export function extractSessionMetadataTailPatch(
  tail: string,
  skipTitleRefresh: boolean,
  dependencies: SessionMetadataTailDependencies,
): SessionMetadataTailPatch {
  const patch: SessionMetadataTailPatch = {}
  const tailLines = tail.split('\n')

  if (!skipTitleRefresh) {
    const titleLine = tailLines.findLast(line =>
      line.startsWith('{"type":"custom-title"'),
    )
    if (titleLine) {
      const title = dependencies.extractStringField(titleLine, 'customTitle')
      if (title !== undefined) patch.customTitle = title || undefined
    }
  }

  const tagLine = tailLines.findLast(line =>
    line.startsWith('{"type":"tag"'),
  )
  if (tagLine) {
    const tag = dependencies.extractStringField(tagLine, 'tag')
    if (tag !== undefined) patch.tag = tag || undefined
  }

  return patch
}
