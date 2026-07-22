export type ApiMetricsEntry = {
  ttftMs: number
  firstTokenTime: number
  lastTokenTime: number
  responseLengthBaseline: number
  /** Response length captured when the last streamed content arrived. */
  endResponseLength: number
}

export type ApiMetricsSummary = {
  ttftMs: number
  otps: number
  isP50: boolean
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
    : sorted[mid]!
}

/** Project per-request streaming measurements into the displayed turn summary. */
export function aggregateApiMetrics(
  entries: readonly ApiMetricsEntry[],
): ApiMetricsSummary | null {
  if (entries.length === 0) return null

  const ttfts = entries.map(entry => entry.ttftMs)
  const otpsValues = entries.map(entry => {
    const delta = Math.round(
      (entry.endResponseLength - entry.responseLengthBaseline) / 4,
    )
    const samplingMs = entry.lastTokenTime - entry.firstTokenTime
    return samplingMs > 0 ? Math.round(delta / (samplingMs / 1000)) : 0
  })
  const isP50 = entries.length > 1

  return {
    ttftMs: isP50 ? median(ttfts) : ttfts[0]!,
    otps: isP50 ? median(otpsValues) : otpsValues[0]!,
    isP50,
  }
}
