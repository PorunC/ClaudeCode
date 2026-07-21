import capitalize from 'lodash-es/capitalize.js'
import { basename } from 'path'

export type IdeType =
  | 'cursor'
  | 'windsurf'
  | 'vscode'
  | 'pycharm'
  | 'intellij'
  | 'webstorm'
  | 'phpstorm'
  | 'rubymine'
  | 'clion'
  | 'goland'
  | 'rider'
  | 'datagrip'
  | 'appcode'
  | 'dataspell'
  | 'aqua'
  | 'gateway'
  | 'fleet'
  | 'androidstudio'

export type IdeKind = 'vscode' | 'jetbrains'

type IdeIdentity = Readonly<{
  kind: IdeKind
  displayName: string
}>

const IDE_IDENTITIES = {
  cursor: { kind: 'vscode', displayName: 'Cursor' },
  windsurf: { kind: 'vscode', displayName: 'Windsurf' },
  vscode: { kind: 'vscode', displayName: 'VS Code' },
  intellij: { kind: 'jetbrains', displayName: 'IntelliJ IDEA' },
  pycharm: { kind: 'jetbrains', displayName: 'PyCharm' },
  webstorm: { kind: 'jetbrains', displayName: 'WebStorm' },
  phpstorm: { kind: 'jetbrains', displayName: 'PhpStorm' },
  rubymine: { kind: 'jetbrains', displayName: 'RubyMine' },
  clion: { kind: 'jetbrains', displayName: 'CLion' },
  goland: { kind: 'jetbrains', displayName: 'GoLand' },
  rider: { kind: 'jetbrains', displayName: 'Rider' },
  datagrip: { kind: 'jetbrains', displayName: 'DataGrip' },
  appcode: { kind: 'jetbrains', displayName: 'AppCode' },
  dataspell: { kind: 'jetbrains', displayName: 'DataSpell' },
  aqua: { kind: 'jetbrains', displayName: 'Aqua' },
  gateway: { kind: 'jetbrains', displayName: 'Gateway' },
  fleet: { kind: 'jetbrains', displayName: 'Fleet' },
  androidstudio: { kind: 'jetbrains', displayName: 'Android Studio' },
} as const satisfies Readonly<Record<IdeType, IdeIdentity>>

const EDITOR_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  code: 'VS Code',
  cursor: 'Cursor',
  windsurf: 'Windsurf',
  antigravity: 'Antigravity',
  vi: 'Vim',
  vim: 'Vim',
  nano: 'nano',
  notepad: 'Notepad',
  'start /wait notepad': 'Notepad',
  emacs: 'Emacs',
  subl: 'Sublime Text',
  atom: 'Atom',
}

export function isVSCodeIde(ide: IdeType | null): boolean {
  if (!ide) return false
  const identity = IDE_IDENTITIES[ide]
  return identity && identity.kind === 'vscode'
}

export function isJetBrainsIde(ide: IdeType | null): boolean {
  if (!ide) return false
  const identity = IDE_IDENTITIES[ide]
  return identity && identity.kind === 'jetbrains'
}

export function getKnownIdeDisplayName(
  ide: string | null,
): string | undefined {
  if (!ide) return undefined
  return IDE_IDENTITIES[ide as IdeType]?.displayName
}

export function toIDEDisplayName(terminal: string | null): string {
  if (!terminal) return 'IDE'

  const knownDisplayName = getKnownIdeDisplayName(terminal)
  if (knownDisplayName) return knownDisplayName

  const editorName = EDITOR_DISPLAY_NAMES[terminal.toLowerCase().trim()]
  if (editorName) return editorName

  const command = terminal.split(' ')[0]
  const commandName = command ? basename(command).toLowerCase() : null
  if (commandName) {
    return EDITOR_DISPLAY_NAMES[commandName] ?? capitalize(commandName)
  }

  return capitalize(terminal)
}
