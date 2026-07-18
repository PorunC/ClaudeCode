import {
  type ModelAllowlistDependencies,
  isModelAllowedByList,
} from '../../domain/model/allowlist.js'
import { resolveOverriddenModel } from '../../infrastructure/model/modelIdentity.js'
import { getSettings_DEPRECATED } from '../settings/settings.js'
import { isModelAlias, isModelFamilyAlias } from './aliases.js'
import { parseUserSpecifiedModel } from './model.js'

const modelAllowlistDependencies: ModelAllowlistDependencies = {
  isModelAlias,
  isModelFamilyAlias,
  resolveModelAlias: parseUserSpecifiedModel,
  resolveModelOverride: resolveOverriddenModel,
}

/**
 * Settings-backed compatibility facade for the pure model allowlist rules.
 */
export function isModelAllowed(model: string): boolean {
  const { availableModels } = getSettings_DEPRECATED() || {}
  return isModelAllowedByList(
    model,
    availableModels,
    modelAllowlistDependencies,
  )
}
