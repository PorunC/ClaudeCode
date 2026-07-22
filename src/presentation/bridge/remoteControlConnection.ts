export type RemoteControlConnection = Readonly<{
  bridgeSessionId: string
  environmentId: string
  sessionIngressUrl: string
}>

export type RemoteControlConnectionResponse = Readonly<{
  session_url: string
  connect_url: string
  environment_id: string
}>

export type RemoteControlConnectionProjectorDependencies = Readonly<{
  buildSessionUrl(sessionId: string, ingressUrl: string): string
  buildConnectUrl(environmentId: string, ingressUrl: string): string
}>

/** Compose the SDK remote-control response projector over URL formatters. */
export function createRemoteControlConnectionProjector(
  dependencies: RemoteControlConnectionProjectorDependencies,
): (connection: RemoteControlConnection) => RemoteControlConnectionResponse {
  return connection => ({
    session_url: dependencies.buildSessionUrl(
      connection.bridgeSessionId,
      connection.sessionIngressUrl,
    ),
    connect_url: dependencies.buildConnectUrl(
      connection.environmentId,
      connection.sessionIngressUrl,
    ),
    environment_id: connection.environmentId,
  })
}
