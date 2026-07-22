export type TerminalEditor = 'VSCode' | 'Cursor' | 'Windsurf'

export type TerminalSetupOutcome =
  | { kind: 'no-op' }
  | { kind: 'remote-editor'; editor: TerminalEditor }
  | {
      kind: 'editor-backup-failed'
      editor: TerminalEditor
      configPath: string
      backupPath: string
    }
  | {
      kind: 'editor-binding-exists'
      editor: TerminalEditor
      configPath: string
    }
  | {
      kind: 'editor-binding-installed'
      editor: TerminalEditor
      configPath: string
    }
  | { kind: 'apple-terminal-configured' }
  | {
      kind: 'alacritty-backup-failed'
      configPath: string
      backupPath: string
    }
  | { kind: 'alacritty-binding-exists'; configPath: string }
  | { kind: 'alacritty-binding-installed'; configPath: string }
  | {
      kind: 'zed-backup-failed'
      configPath: string
      backupPath: string
    }
  | { kind: 'zed-binding-exists'; configPath: string }
  | { kind: 'zed-binding-installed'; configPath: string }

export type TerminalSetupDependencies = Readonly<{
  getTerminal(): string | null
  configureAppleTerminal(): Promise<TerminalSetupOutcome>
  installEditorBinding(editor: TerminalEditor): Promise<TerminalSetupOutcome>
  installAlacrittyBinding(): Promise<TerminalSetupOutcome>
  installZedBinding(): Promise<TerminalSetupOutcome>
  recordSuccessfulSetup(terminal: string | null): void
  markOnboardingComplete(): void
}>

export type SetupTerminalUseCase = () => Promise<TerminalSetupOutcome>

/** Configure the detected terminal, then record the established setup state. */
export function createSetupTerminalUseCase(
  dependencies: TerminalSetupDependencies,
): SetupTerminalUseCase {
  return async function setupTerminal(): Promise<TerminalSetupOutcome> {
    const terminal = dependencies.getTerminal()
    let outcome: TerminalSetupOutcome = { kind: 'no-op' }

    switch (terminal) {
      case 'Apple_Terminal':
        outcome = await dependencies.configureAppleTerminal()
        break
      case 'vscode':
        outcome = await dependencies.installEditorBinding('VSCode')
        break
      case 'cursor':
        outcome = await dependencies.installEditorBinding('Cursor')
        break
      case 'windsurf':
        outcome = await dependencies.installEditorBinding('Windsurf')
        break
      case 'alacritty':
        outcome = await dependencies.installAlacrittyBinding()
        break
      case 'zed':
        outcome = await dependencies.installZedBinding()
        break
    }

    dependencies.recordSuccessfulSetup(terminal)
    dependencies.markOnboardingComplete()
    return outcome
  }
}
