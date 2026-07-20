import { mkdir, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { setClipboard } from '../../ink/termio/osc.js'

const COPY_DIRECTORY = join(tmpdir(), 'claude')

export type TerminalClipboardDependencies = {
  setClipboard(text: string): Promise<string | undefined>
  writeStdout(output: string): void
}

const defaultClipboardDependencies: TerminalClipboardDependencies = {
  setClipboard,
  writeStdout: output => {
    process.stdout.write(output)
  },
}

/** Emit clipboard protocol output through the active terminal. */
export async function copyTextToTerminalClipboard(
  text: string,
  dependencies: TerminalClipboardDependencies = defaultClipboardDependencies,
): Promise<void> {
  const raw = await dependencies.setClipboard(text)
  if (raw) dependencies.writeStdout(raw)
}

/** Write a reliable fallback copy into the established temporary directory. */
export async function writeCopyFallbackFile(
  text: string,
  filename: string,
  directory: string = COPY_DIRECTORY,
): Promise<string> {
  const filePath = join(directory, filename)
  await mkdir(directory, { recursive: true })
  await writeFile(filePath, text, 'utf-8')
  return filePath
}
