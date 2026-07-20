import { mkdir, writeFile } from 'fs/promises'
import { dirname } from 'path'
import type { KeybindingsConfigurationCreation } from '../../application/keybindings/openKeybindingsConfiguration.js'
import { getErrnoCode } from '../../utils/errors.js'
import { editFileInEditor } from '../../utils/promptEditor.js'

/** Exclusively create the configuration file while preserving an existing one. */
export async function createKeybindingsConfigurationFile(
  configurationPath: string,
  generateContents: () => string,
): Promise<KeybindingsConfigurationCreation> {
  await mkdir(dirname(configurationPath), { recursive: true })

  try {
    await writeFile(configurationPath, generateContents(), {
      encoding: 'utf-8',
      flag: 'wx',
    })
    return 'created'
  } catch (error: unknown) {
    if (getErrnoCode(error) === 'EEXIST') return 'already-exists'
    throw error
  }
}

/** Open the configuration through the established Ink-aware editor adapter. */
export function openKeybindingsConfigurationInEditor(
  configurationPath: string,
): { error?: string } {
  return editFileInEditor(configurationPath)
}
