import * as React from 'react'
import {
  clearAuthRelatedCaches,
  performLogout,
  performLogoutCommand,
} from '../../bootstrap/logout.js'
import { runLogoutCommand } from '../../presentation/commands/logout.js'

// Compatibility exports for restored callers.
export { clearAuthRelatedCaches, performLogout }

export async function call(): Promise<React.ReactNode> {
  return runLogoutCommand(performLogoutCommand)
}
