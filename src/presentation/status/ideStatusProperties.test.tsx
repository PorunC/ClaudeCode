import { describe, expect, test } from 'bun:test'
import { isValidElement, type ReactNode } from 'react'
import stripAnsi from 'strip-ansi'
import { formatIDEStatusProperties } from './ideStatusProperties.js'

function flattenText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return ''
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
  if (Array.isArray(node)) return node.map(flattenText).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return flattenText(node.props.children)
  }
  return ''
}

describe('IDE status property presentation', () => {
  test('preserves extension installation error output', () => {
    const [property] = formatIDEStatusProperties(
      {
        ideClient: undefined,
        ideClientName: null,
        ideInstallationStatus: {
          installed: false,
          error: 'permission denied',
          installedVersion: null,
          ideType: 'vscode',
        },
      },
      'dark',
    )

    expect(property?.label).toBe('IDE')
    expect(stripAnsi(flattenText(property?.value))).toContain(
      'Error installing VS Code extension: permission denied\nPlease restart your IDE and try again.',
    )
  })

  test('preserves connected extension version output', () => {
    const base = {
      ideClientName: null,
      ideInstallationStatus: {
        installed: true,
        error: null,
        installedVersion: '1.2.3',
        ideType: 'cursor' as const,
      },
    }

    expect(
      formatIDEStatusProperties(
        {
          ...base,
          ideClient: {
            name: 'ide',
            type: 'connected',
            serverInfo: { version: '1.2.3' },
          },
        },
        'dark',
      ),
    ).toEqual([
      {
        label: 'IDE',
        value: 'Connected to Cursor extension version 1.2.3',
      },
    ])
    expect(
      formatIDEStatusProperties(
        {
          ...base,
          ideClient: {
            name: 'ide',
            type: 'connected',
            serverInfo: { version: '2.0.0' },
          },
        },
        'dark',
      ),
    ).toEqual([
      {
        label: 'IDE',
        value:
          'Connected to Cursor extension version 1.2.3 (server version: 2.0.0)',
      },
    ])
  })

  test('preserves installed JetBrains plugin output', () => {
    expect(
      formatIDEStatusProperties(
        {
          ideClient: undefined,
          ideClientName: null,
          ideInstallationStatus: {
            installed: true,
            error: null,
            installedVersion: '3.0.0',
            ideType: 'intellij',
          },
        },
        'dark',
      ),
    ).toEqual([
      {
        label: 'IDE',
        value: 'Installed IntelliJ IDEA plugin',
      },
    ])
  })

  test('preserves connected and disconnected client output', () => {
    expect(
      formatIDEStatusProperties(
        {
          ideClient: { name: 'ide', type: 'connected' },
          ideClientName: 'Windsurf',
          ideInstallationStatus: null,
        },
        'dark',
      ),
    ).toEqual([
      { label: 'IDE', value: 'Connected to Windsurf extension' },
    ])

    const [failed] = formatIDEStatusProperties(
      {
        ideClient: { name: 'ide', type: 'failed' },
        ideClientName: null,
        ideInstallationStatus: null,
      },
      'dark',
    )
    expect(failed?.label).toBe('IDE')
    expect(stripAnsi(String(failed?.value))).toContain(
      'Not connected to IDE',
    )
  })

  test('does not fall back to connection output after an install result', () => {
    expect(
      formatIDEStatusProperties(
        {
          ideClient: { name: 'ide', type: 'connected' },
          ideClientName: null,
          ideInstallationStatus: {
            installed: false,
            error: null,
            installedVersion: null,
            ideType: 'vscode',
          },
        },
        'dark',
      ),
    ).toEqual([])
  })

  test('does not own terminal or Bootstrap reads', async () => {
    const source = await Bun.file(
      new URL('./ideStatusProperties.tsx', import.meta.url),
    ).text()

    expect(source).not.toContain('getIdeClientName')
    expect(source).not.toContain('/bootstrap/')
    expect(source).not.toContain('/infrastructure/')
    expect(source).not.toContain('/services/')
    expect(source).not.toContain('process.')
  })
})
