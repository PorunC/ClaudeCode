import chalk from 'chalk'
import { pathToFileURL } from 'url'
import type { TerminalSetupOutcome } from '../../application/terminalSetup/setupTerminal.js'
import {
  getNativeCSIuTerminalDisplayName as getNativeTerminalDisplayName,
  shouldOfferTerminalSetup as shouldOfferSetup,
} from '../../domain/terminalSetup/terminalCapabilities.js'
import { supportsHyperlinks } from '../../ink/supports-hyperlinks.js'
import { color } from '../../ink.js'
import type { ToolUseContext } from '../../Tool.js'
import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'
import type { ThemeName } from '../../utils/theme.js'

const EOL = '\n'

export type TerminalSetupPresentationRuntime = Readonly<{
  getTerminal(): string | null
  getOperatingSystem(): string
  getPlatform(): 'macos' | 'windows' | 'wsl' | 'linux' | 'unknown'
  runSetup(): Promise<TerminalSetupOutcome>
  shouldInstallShellCompletion(): boolean
  installShellCompletion(theme: ThemeName): Promise<string>
  isShiftEnterKeyBindingInstalled(): boolean
  hasUsedBackslashReturn(): boolean
  markBackslashReturnUsed(): void
}>

function formatPathLink(filePath: string): string {
  if (!supportsHyperlinks()) return filePath
  const fileUrl = pathToFileURL(filePath).href
  return `\x1b]8;;${fileUrl}\x07${filePath}\x1b]8;;\x07`
}

export function formatTerminalSetupOutcome(
  outcome: TerminalSetupOutcome,
  theme: ThemeName,
): string {
  switch (outcome.kind) {
    case 'no-op':
      return ''
    case 'remote-editor':
      return `${color('warning', theme)(`Cannot install keybindings from a remote ${outcome.editor} session.`)}${EOL}${EOL}${outcome.editor} keybindings must be installed on your local machine, not the remote server.${EOL}${EOL}To install the Shift+Enter keybinding:${EOL}1. Open ${outcome.editor} on your local machine (not connected to remote)${EOL}2. Open the Command Palette (Cmd/Ctrl+Shift+P) → "Preferences: Open Keyboard Shortcuts (JSON)"${EOL}3. Add this keybinding (the file must be a JSON array):${EOL}${EOL}${chalk.dim(`[
  {
    "key": "shift+enter",
    "command": "workbench.action.terminal.sendSequence",
    "args": { "text": "\\u001b\\r" },
    "when": "terminalFocus"
  }
]`)}${EOL}`
    case 'editor-backup-failed':
      return `${color('warning', theme)(`Error backing up existing ${outcome.editor} terminal keybindings. Bailing out.`)}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}${chalk.dim(`Backup path: ${formatPathLink(outcome.backupPath)}`)}${EOL}`
    case 'editor-binding-exists':
      return `${color('warning', theme)(`Found existing ${outcome.editor} terminal Shift+Enter key binding. Remove it to continue.`)}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}`
    case 'editor-binding-installed':
      return `${color('success', theme)(`Installed ${outcome.editor} terminal Shift+Enter key binding`)}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}`
    case 'apple-terminal-configured':
      return `${color('success', theme)('Configured Terminal.app settings:')}${EOL}${color('success', theme)('- Enabled "Use Option as Meta key"')}${EOL}${color('success', theme)('- Switched to visual bell')}${EOL}${chalk.dim('Option+Enter will now enter a newline.')}${EOL}${chalk.dim('You must restart Terminal.app for changes to take effect.', theme)}${EOL}`
    case 'alacritty-backup-failed':
      return `${color('warning', theme)('Error backing up existing Alacritty config. Bailing out.')}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}${chalk.dim(`Backup path: ${formatPathLink(outcome.backupPath)}`)}${EOL}`
    case 'alacritty-binding-exists':
      return `${color('warning', theme)('Found existing Alacritty Shift+Enter key binding. Remove it to continue.')}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}`
    case 'alacritty-binding-installed':
      return `${color('success', theme)('Installed Alacritty Shift+Enter key binding')}${EOL}${color('success', theme)('You may need to restart Alacritty for changes to take effect')}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}`
    case 'zed-backup-failed':
      return `${color('warning', theme)('Error backing up existing Zed keymap. Bailing out.')}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}${chalk.dim(`Backup path: ${formatPathLink(outcome.backupPath)}`)}${EOL}`
    case 'zed-binding-exists':
      return `${color('warning', theme)('Found existing Zed Shift+Enter key binding. Remove it to continue.')}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}`
    case 'zed-binding-installed':
      return `${color('success', theme)('Installed Zed Shift+Enter key binding')}${EOL}${chalk.dim(`See ${formatPathLink(outcome.configPath)}`)}${EOL}`
  }
}

export function createTerminalSetupPresentation(
  runtime: TerminalSetupPresentationRuntime,
) {
  function getNativeCSIuTerminalDisplayName(): string | null {
    return getNativeTerminalDisplayName(runtime.getTerminal())
  }

  function shouldOfferTerminalSetup(): boolean {
    return shouldOfferSetup(
      runtime.getOperatingSystem(),
      runtime.getTerminal(),
    )
  }

  async function setupTerminal(theme: ThemeName): Promise<string> {
    const outcome = await runtime.runSetup()
    let result = formatTerminalSetupOutcome(outcome, theme)
    if (runtime.shouldInstallShellCompletion()) {
      result += await runtime.installShellCompletion(theme)
    }
    return result
  }

  async function call(
    onDone: LocalJSXCommandOnDone,
    context: ToolUseContext & LocalJSXCommandContext,
    _args: string,
  ): Promise<null> {
    const nativeTerminal = getNativeCSIuTerminalDisplayName()
    if (nativeTerminal) {
      onDone(`Shift+Enter is natively supported in ${nativeTerminal}.

No configuration needed. Just use Shift+Enter to add newlines.`)
      return null
    }

    if (!shouldOfferTerminalSetup()) {
      const terminalName = runtime.getTerminal() || 'your current terminal'
      const currentPlatform = runtime.getPlatform()
      let platformTerminals = ''
      if (currentPlatform === 'macos') {
        platformTerminals = '   • macOS: Apple Terminal\n'
      } else if (currentPlatform === 'windows') {
        platformTerminals = '   • Windows: Windows Terminal\n'
      }
      onDone(`Terminal setup cannot be run from ${terminalName}.

This command configures a convenient Shift+Enter shortcut for multi-line prompts.
${chalk.dim('Note: You can already use backslash (\\\\) + return to add newlines.')}

To set up the shortcut (optional):
1. Exit tmux/screen temporarily
2. Run /terminal-setup directly in one of these terminals:
${platformTerminals}   • IDE: VSCode, Cursor, Windsurf, Zed
   • Other: Alacritty
3. Return to tmux/screen - settings will persist

${chalk.dim('Note: iTerm2, WezTerm, Ghostty, Kitty, and Warp support Shift+Enter natively.')}`)
      return null
    }

    onDone(await setupTerminal(context.options.theme))
    return null
  }

  return Object.freeze({
    call,
    getNativeCSIuTerminalDisplayName,
    setupTerminal,
    shouldOfferTerminalSetup,
    isShiftEnterKeyBindingInstalled:
      runtime.isShiftEnterKeyBindingInstalled,
    hasUsedBackslashReturn: runtime.hasUsedBackslashReturn,
    markBackslashReturnUsed: runtime.markBackslashReturnUsed,
  })
}
