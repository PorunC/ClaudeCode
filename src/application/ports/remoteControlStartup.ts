export type RemoteControlStartupPolicyPort = {
  getAutoConnectDefault(): boolean
}

const defaultPort: RemoteControlStartupPolicyPort = {
  getAutoConnectDefault: () => false,
}

let port: RemoteControlStartupPolicyPort = defaultPort

export function setRemoteControlStartupPolicyPort(
  nextPort: RemoteControlStartupPolicyPort,
): void {
  port = nextPort
}

export function getCcrAutoConnectDefault(): boolean {
  return port.getAutoConnectDefault()
}

export function resolveRemoteControlAtStartup(
  explicit: boolean | undefined,
): boolean {
  return explicit ?? getCcrAutoConnectDefault()
}

export function resetRemoteControlStartupPolicyPort(): void {
  port = defaultPort
}
