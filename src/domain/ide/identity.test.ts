import { describe, expect, test } from 'bun:test'
import {
  getKnownIdeDisplayName,
  isJetBrainsIde,
  isVSCodeIde,
  type IdeKind,
  type IdeType,
} from './identity.js'

const IDENTITIES: ReadonlyArray<
  readonly [IdeType, IdeKind, string]
> = [
  ['cursor', 'vscode', 'Cursor'],
  ['windsurf', 'vscode', 'Windsurf'],
  ['vscode', 'vscode', 'VS Code'],
  ['intellij', 'jetbrains', 'IntelliJ IDEA'],
  ['pycharm', 'jetbrains', 'PyCharm'],
  ['webstorm', 'jetbrains', 'WebStorm'],
  ['phpstorm', 'jetbrains', 'PhpStorm'],
  ['rubymine', 'jetbrains', 'RubyMine'],
  ['clion', 'jetbrains', 'CLion'],
  ['goland', 'jetbrains', 'GoLand'],
  ['rider', 'jetbrains', 'Rider'],
  ['datagrip', 'jetbrains', 'DataGrip'],
  ['appcode', 'jetbrains', 'AppCode'],
  ['dataspell', 'jetbrains', 'DataSpell'],
  ['aqua', 'jetbrains', 'Aqua'],
  ['gateway', 'jetbrains', 'Gateway'],
  ['fleet', 'jetbrains', 'Fleet'],
  ['androidstudio', 'jetbrains', 'Android Studio'],
]

describe('IDE identity rules', () => {
  test('classifies every supported IDE and preserves its display name', () => {
    for (const [ide, kind, displayName] of IDENTITIES) {
      expect(isVSCodeIde(ide)).toBe(kind === 'vscode')
      expect(isJetBrainsIde(ide)).toBe(kind === 'jetbrains')
      expect(getKnownIdeDisplayName(ide)).toBe(displayName)
    }
  })

  test('preserves null and unknown runtime fallbacks', () => {
    expect(isVSCodeIde(null)).toBe(false)
    expect(isJetBrainsIde(null)).toBe(false)
    expect(getKnownIdeDisplayName(null)).toBeUndefined()
    expect(getKnownIdeDisplayName('unknown')).toBeUndefined()
    expect(isVSCodeIde('unknown' as IdeType)).toBeUndefined()
    expect(isJetBrainsIde('unknown' as IdeType)).toBeUndefined()
  })
})
