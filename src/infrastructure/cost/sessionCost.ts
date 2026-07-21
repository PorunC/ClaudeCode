import { formatTotalCost } from '../../cost-tracker.js'

/** Read and format the current session's legacy global cost state. */
export function formatCurrentSessionCost(): string {
  return formatTotalCost()
}
