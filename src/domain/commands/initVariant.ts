export type InitVariant = 'legacy' | 'new'

export type InitVariantInputs = Readonly<{
  newInitEnabled: boolean
  internalUser: boolean
  environmentEnabled: boolean
}>

/** Select the `/init` behavior without reading gates or runtime state. */
export function selectInitVariant({
  newInitEnabled,
  internalUser,
  environmentEnabled,
}: InitVariantInputs): InitVariant {
  return newInitEnabled && (internalUser || environmentEnabled)
    ? 'new'
    : 'legacy'
}
