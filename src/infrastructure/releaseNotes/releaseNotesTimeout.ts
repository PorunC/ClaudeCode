/** Preserve the command's historical rejecting timer without cancellation. */
export function createReleaseNotesTimeout(delayMs: number): Promise<void> {
  return new Promise((_, reject) => {
    setTimeout(rej => rej(new Error('Timeout')), delayMs, reject)
  })
}
