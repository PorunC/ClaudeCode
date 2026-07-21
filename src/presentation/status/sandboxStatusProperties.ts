import type { SandboxStatusSnapshot } from '../../application/status/loadSandboxStatus.js'

export type SandboxStatusProperty = Readonly<{
  label?: string
  value: string
}>

/** Format the optional ant-build sandbox status for terminal presentation. */
export function formatSandboxStatusProperties(
  status: SandboxStatusSnapshot,
): SandboxStatusProperty[] {
  if (status === null) return []

  return [
    {
      label: 'Bash Sandbox',
      value: status.isSandboxed ? 'Enabled' : 'Disabled',
    },
  ]
}
