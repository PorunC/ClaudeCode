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
