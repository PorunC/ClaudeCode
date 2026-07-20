/** Write a diagnostic after Ink has released terminal ownership. */
export function writeStderr(message: string): void {
  process.stderr.write(message)
}
