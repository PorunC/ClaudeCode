import * as React from 'react'
import type { LogoutCommand } from '../../application/auth/logout.js'
import { Text } from '../../ink.js'

/** Run the application logout flow and render the established confirmation. */
export async function runLogoutCommand(
  logout: LogoutCommand,
): Promise<React.ReactNode> {
  await logout()
  return <Text>Successfully logged out from your Anthropic account.</Text>
}
