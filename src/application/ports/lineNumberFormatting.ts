export type LineNumberFormattingPort = {
  isCompactLinePrefixEnabled(): boolean
}

const defaultPort: LineNumberFormattingPort = {
  // The GrowthBook killswitch defaults to false, so compact is the safe
  // pre-composition behavior.
  isCompactLinePrefixEnabled: () => true,
}

let port: LineNumberFormattingPort = defaultPort

export function setLineNumberFormattingPort(
  nextPort: LineNumberFormattingPort,
): void {
  port = nextPort
}

export function isCompactLinePrefixEnabled(): boolean {
  return port.isCompactLinePrefixEnabled()
}

export function resetLineNumberFormattingPort(): void {
  port = defaultPort
}
