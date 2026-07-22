export type ReadStateSeed = {
  content: string
  timestamp: number
  offset: undefined
  limit: undefined
}

/** A seed is safe only while the observed client timestamp is current. */
export function shouldSeedReadState(
  diskMtimeMs: number,
  observedMtime: number,
): boolean {
  return Math.floor(diskMtimeMs) <= observedMtime
}

/** Project the normalized text and timestamp into the read-state cache shape. */
export function createReadStateSeed(
  rawContent: string,
  diskMtimeMs: number,
): ReadStateSeed {
  const content = (
    rawContent.charCodeAt(0) === 0xfeff ? rawContent.slice(1) : rawContent
  ).replaceAll('\r\n', '\n')

  return {
    content,
    timestamp: Math.floor(diskMtimeMs),
    offset: undefined,
    limit: undefined,
  }
}
