import {
  openKeybindingsConfiguration,
  type OpenKeybindingsConfigurationUseCase,
} from '../application/keybindings/openKeybindingsConfiguration.js'
import {
  createKeybindingsConfigurationFile,
  openKeybindingsConfigurationInEditor,
} from '../infrastructure/keybindings/keybindingsConfigurationFile.js'
import { getKeybindingsPath } from '../keybindings/loadUserBindings.js'
import { generateKeybindingsTemplate } from '../keybindings/template.js'
import { isKeybindingsCommandEnabled } from './keybindingsFeature.js'

/** Production binding for the keybindings configuration command. */
export const openKeybindingsConfigurationUseCase: OpenKeybindingsConfigurationUseCase =
  () =>
    openKeybindingsConfiguration({
      isEnabled: isKeybindingsCommandEnabled,
      getConfigurationPath: getKeybindingsPath,
      createConfigurationFile: path =>
        createKeybindingsConfigurationFile(
          path,
          generateKeybindingsTemplate,
        ),
      openInEditor: openKeybindingsConfigurationInEditor,
    })
