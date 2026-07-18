import {
  firstPartyNameToCanonical,
  resolveModelOverride,
} from '../../domain/model/identity.js'
import { getInitialSettings } from '../../utils/settings/settings.js'

export function resolveOverriddenModel(modelId: string): string {
  try {
    return resolveModelOverride(
      modelId,
      getInitialSettings().modelOverrides ?? undefined,
    )
  } catch {
    return modelId
  }
}

export function getCanonicalName(fullModelName: string): string {
  return firstPartyNameToCanonical(resolveOverriddenModel(fullModelName))
}
