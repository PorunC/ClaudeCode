import {
  getBridgeBaseUrlOverride,
  getBridgeTokenOverride,
} from '../../bridge/bridgeConfig.js'

/**
 * Start the established best-effort bridge title update without blocking rename.
 * The bridge adapter retags v2 `cse_*` IDs for the compatibility endpoint.
 */
export function startBridgeSessionTitleSync(
  bridgeSessionId: string,
  name: string,
): void {
  const tokenOverride = getBridgeTokenOverride()
  void import('../../bridge/createSession.js').then(
    ({ updateBridgeSessionTitle }) =>
      updateBridgeSessionTitle(bridgeSessionId, name, {
        baseUrl: getBridgeBaseUrlOverride(),
        getAccessToken: tokenOverride ? () => tokenOverride : undefined,
      }).catch(() => {}),
  )
}
