export type ModelAllowlistDependencies = {
  isModelAlias(model: string): boolean
  isModelFamilyAlias(model: string): boolean
  resolveModelAlias(model: string): string
  resolveModelOverride(model: string): string
}

function modelBelongsToFamily(
  model: string,
  family: string,
  dependencies: ModelAllowlistDependencies,
): boolean {
  if (model.includes(family)) {
    return true
  }
  if (dependencies.isModelAlias(model)) {
    return dependencies.resolveModelAlias(model).toLowerCase().includes(family)
  }
  return false
}

function prefixMatchesModel(modelName: string, prefix: string): boolean {
  if (!modelName.startsWith(prefix)) {
    return false
  }
  return modelName.length === prefix.length || modelName[prefix.length] === '-'
}

function modelMatchesVersionPrefix(
  model: string,
  entry: string,
  dependencies: ModelAllowlistDependencies,
): boolean {
  const resolvedModel = dependencies.isModelAlias(model)
    ? dependencies.resolveModelAlias(model).toLowerCase()
    : model

  if (prefixMatchesModel(resolvedModel, entry)) {
    return true
  }
  return (
    !entry.startsWith('claude-') &&
    prefixMatchesModel(resolvedModel, `claude-${entry}`)
  )
}

function familyHasSpecificEntries(
  family: string,
  allowlist: readonly string[],
  dependencies: ModelAllowlistDependencies,
): boolean {
  for (const entry of allowlist) {
    if (dependencies.isModelFamilyAlias(entry)) {
      continue
    }
    const index = entry.indexOf(family)
    if (index === -1) {
      continue
    }
    const afterFamily = index + family.length
    if (afterFamily === entry.length || entry[afterFamily] === '-') {
      return true
    }
  }
  return false
}

export function isModelAllowedByList(
  model: string,
  availableModels: readonly string[] | undefined,
  dependencies: ModelAllowlistDependencies,
): boolean {
  if (!availableModels) {
    return true
  }
  if (availableModels.length === 0) {
    return false
  }

  // Override values are intentionally matched before case/whitespace normalization.
  const resolvedModel = dependencies.resolveModelOverride(model)
  const normalizedModel = resolvedModel.trim().toLowerCase()
  const normalizedAllowlist = availableModels.map(entry =>
    entry.trim().toLowerCase(),
  )

  if (normalizedAllowlist.includes(normalizedModel)) {
    if (
      !dependencies.isModelFamilyAlias(normalizedModel) ||
      !familyHasSpecificEntries(
        normalizedModel,
        normalizedAllowlist,
        dependencies,
      )
    ) {
      return true
    }
  }

  for (const entry of normalizedAllowlist) {
    if (
      dependencies.isModelFamilyAlias(entry) &&
      !familyHasSpecificEntries(entry, normalizedAllowlist, dependencies) &&
      modelBelongsToFamily(normalizedModel, entry, dependencies)
    ) {
      return true
    }
  }

  if (dependencies.isModelAlias(normalizedModel)) {
    const resolved = dependencies
      .resolveModelAlias(normalizedModel)
      .toLowerCase()
    if (normalizedAllowlist.includes(resolved)) {
      return true
    }
  }

  for (const entry of normalizedAllowlist) {
    if (
      !dependencies.isModelFamilyAlias(entry) &&
      dependencies.isModelAlias(entry)
    ) {
      const resolved = dependencies.resolveModelAlias(entry).toLowerCase()
      if (resolved === normalizedModel) {
        return true
      }
    }
  }

  for (const entry of normalizedAllowlist) {
    if (
      !dependencies.isModelFamilyAlias(entry) &&
      !dependencies.isModelAlias(entry) &&
      modelMatchesVersionPrefix(normalizedModel, entry, dependencies)
    ) {
      return true
    }
  }

  return false
}
