import { getRemoteSessionUrl } from '../constants/product.js'

export type UltraplanSessionUrlComposition = Readonly<{
  getSessionIngressUrl(): string | undefined
}>

/** Bind the remote session URL environment value outside the command facade. */
export function createUltraplanSessionUrl(
  composition: UltraplanSessionUrlComposition,
): (sessionId: string) => string {
  return sessionId =>
    getRemoteSessionUrl(sessionId, composition.getSessionIngressUrl())
}

export const getUltraplanSessionUrl = createUltraplanSessionUrl({
  getSessionIngressUrl: () => process.env.SESSION_INGRESS_URL,
})
