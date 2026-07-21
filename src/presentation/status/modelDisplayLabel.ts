import chalk from 'chalk'
import type { ModelDisplaySnapshot } from '../../application/status/loadModelDisplay.js'

/** Format model display facts without reading auth or model configuration. */
export function formatModelDisplayLabel(
  snapshot: ModelDisplaySnapshot,
): string {
  if (snapshot.claudeAiDefaultDescription !== null) {
    return `${chalk.bold('Default')} ${snapshot.claudeAiDefaultDescription}`
  }
  return snapshot.baseLabel
}
