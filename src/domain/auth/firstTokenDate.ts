/** Validate the API value without depending on transport or persistence. */
export function isFirstTokenDateValid(value: unknown): boolean {
  if (value === null) return true
  return !isNaN(new Date(value as string).getTime())
}
