import { describe, expect, test } from 'bun:test'
import {
  getKnownIdeDisplayName,
  isJetBrainsIde,
  isVSCodeIde,
  toIDEDisplayName,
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

  test('formats known IDEs, editor commands, paths, and fallbacks', () => {
    expect(toIDEDisplayName('cursor')).toBe('Cursor')
    expect(toIDEDisplayName('intellij')).toBe('IntelliJ IDEA')
    expect(toIDEDisplayName(null)).toBe('IDE')

    const editorNames = [
      ['code', 'VS Code'],
      ['cursor', 'Cursor'],
      ['windsurf', 'Windsurf'],
      ['antigravity', 'Antigravity'],
      ['vi', 'Vim'],
      ['VIM', 'Vim'],
      ['nano', 'nano'],
      ['notepad', 'Notepad'],
      ['start /wait notepad', 'Notepad'],
      ['emacs', 'Emacs'],
      ['subl', 'Sublime Text'],
      ['atom', 'Atom'],
    ] as const
    for (const [editor, displayName] of editorNames) {
      expect(toIDEDisplayName(editor)).toBe(displayName)
    }

    expect(toIDEDisplayName('/usr/bin/code --wait')).toBe('VS Code')
    expect(toIDEDisplayName('/opt/CustomEditor --wait')).toBe(
      'Customeditor',
    )
    expect(toIDEDisplayName('custom-editor')).toBe('Custom-editor')
  })
})
