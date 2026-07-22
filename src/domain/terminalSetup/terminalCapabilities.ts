export const NATIVE_CSIU_TERMINALS = Object.freeze({
  ghostty: 'Ghostty',
  kitty: 'Kitty',
  'iTerm.app': 'iTerm2',
  WezTerm: 'WezTerm',
  WarpTerminal: 'Warp',
} as const)

export function getNativeCSIuTerminalDisplayName(
  terminal: string | null,
): string | null {
  if (!terminal || !(terminal in NATIVE_CSIU_TERMINALS)) return null
  return NATIVE_CSIU_TERMINALS[
    terminal as keyof typeof NATIVE_CSIU_TERMINALS
  ]
}

export function shouldOfferTerminalSetup(
  operatingSystem: string,
  terminal: string | null,
): boolean {
  return (
    (operatingSystem === 'darwin' && terminal === 'Apple_Terminal') ||
    terminal === 'vscode' ||
    terminal === 'cursor' ||
    terminal === 'windsurf' ||
    terminal === 'alacritty' ||
    terminal === 'zed'
  )
}
