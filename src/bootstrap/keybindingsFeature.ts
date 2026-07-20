import { isKeybindingCustomizationEnabled } from '../keybindings/loadUserBindings.js'

/** Production feature-gate binding shared by command discovery and execution. */
export const isKeybindingsCommandEnabled =
  isKeybindingCustomizationEnabled
