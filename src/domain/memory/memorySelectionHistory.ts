export type MemoryPathOption = Readonly<{
  value: string
}>

/** Keep a remembered path only while it remains available for selection. */
export function resolveInitialMemoryPath(
  options: readonly MemoryPathOption[],
  rememberedPath: string | undefined,
): string {
  if (
    rememberedPath &&
    options.some(option => option.value === rememberedPath)
  ) {
    return rememberedPath
  }
  return options[0]?.value || ''
}
