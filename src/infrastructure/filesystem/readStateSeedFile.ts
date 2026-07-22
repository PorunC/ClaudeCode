import { readFile, stat } from 'fs/promises'

/** Read the source mtime used to validate a client-provided read observation. */
export async function readReadStateSeedMtime(filePath: string): Promise<number> {
  return (await stat(filePath)).mtimeMs
}

/** Read the original UTF-8 bytes before Domain content normalization. */
export async function readReadStateSeedContent(
  filePath: string,
): Promise<string> {
  return readFile(filePath, 'utf-8')
}
