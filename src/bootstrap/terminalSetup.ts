import { platform } from 'os'
import { createSetupTerminalUseCase } from '../application/terminalSetup/setupTerminal.js'
import { configureAppleTerminal } from '../infrastructure/terminalSetup/appleTerminalSettings.js'
import { terminalBindingInstallers } from '../infrastructure/terminalSetup/terminalBindingInstallers.js'
import {
  createTerminalSetupPresentation,
  type TerminalSetupPresentationRuntime,
} from '../presentation/commands/terminalSetup.js'
import { maybeMarkProjectOnboardingComplete } from '../projectOnboardingState.js'
import { setupShellCompletion } from '../utils/completionCache.js'
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js'
import { env } from '../utils/env.js'
import { getPlatform } from '../utils/platform.js'

function recordSuccessfulSetup(terminal: string | null): void {
  saveGlobalConfig(current => {
    if (
      ['vscode', 'cursor', 'windsurf', 'alacritty', 'zed'].includes(
        terminal ?? '',
      )
    ) {
      if (current.shiftEnterKeyBindingInstalled === true) return current
      return { ...current, shiftEnterKeyBindingInstalled: true }
    }
    if (terminal === 'Apple_Terminal') {
      if (current.optionAsMetaKeyInstalled === true) return current
      return { ...current, optionAsMetaKeyInstalled: true }
    }
    return current
  })
}

const runSetup = createSetupTerminalUseCase({
  getTerminal: () => env.terminal,
  configureAppleTerminal,
  installEditorBinding: terminalBindingInstallers.installEditorBinding,
  installAlacrittyBinding:
    terminalBindingInstallers.installAlacrittyBinding,
  installZedBinding: terminalBindingInstallers.installZedBinding,
  recordSuccessfulSetup,
  markOnboardingComplete: maybeMarkProjectOnboardingComplete,
})

const runtime: TerminalSetupPresentationRuntime = {
  getTerminal: () => env.terminal,
  getOperatingSystem: platform,
  getPlatform,
  runSetup,
  shouldInstallShellCompletion: () => "external" === 'ant',
  installShellCompletion: setupShellCompletion,
  isShiftEnterKeyBindingInstalled: () =>
    getGlobalConfig().shiftEnterKeyBindingInstalled === true,
  hasUsedBackslashReturn: () =>
    getGlobalConfig().hasUsedBackslashReturn === true,
  markBackslashReturnUsed: () => {
    const config = getGlobalConfig()
    if (!config.hasUsedBackslashReturn) {
      saveGlobalConfig(current => ({
        ...current,
        hasUsedBackslashReturn: true,
      }))
    }
  },
}

const presentation = createTerminalSetupPresentation(runtime)

export const call = presentation.call
export const getNativeCSIuTerminalDisplayName =
  presentation.getNativeCSIuTerminalDisplayName
export const setupTerminal = presentation.setupTerminal
export const shouldOfferTerminalSetup =
  presentation.shouldOfferTerminalSetup
export const isShiftEnterKeyBindingInstalled =
  presentation.isShiftEnterKeyBindingInstalled
export const hasUsedBackslashReturn = presentation.hasUsedBackslashReturn
export const markBackslashReturnUsed = presentation.markBackslashReturnUsed
