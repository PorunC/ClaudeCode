import figures from 'figures'
import * as React from 'react'
import type { IDEStatusSnapshot } from '../../application/status/loadIdeStatus.js'
import {
  isJetBrainsIde,
  toIDEDisplayName,
} from '../../domain/ide/identity.js'
import { color, Text } from '../../ink.js'
import type { ThemeName } from '../../utils/theme.js'

export type IDEStatusProperty = Readonly<{
  label: string
  value: React.ReactNode
}>

/** Format IDE installation and connection facts for terminal presentation. */
export function formatIDEStatusProperties(
  snapshot: IDEStatusSnapshot,
  theme: ThemeName,
): IDEStatusProperty[] {
  const { ideClient, ideClientName, ideInstallationStatus } = snapshot

  if (ideInstallationStatus) {
    const ideName = toIDEDisplayName(ideInstallationStatus.ideType)
    const pluginOrExtension = isJetBrainsIde(
      ideInstallationStatus.ideType,
    )
      ? 'plugin'
      : 'extension'

    if (ideInstallationStatus.error) {
      return [
        {
          label: 'IDE',
          value: (
            <Text>
              {color('error', theme)(figures.cross)} Error installing{' '}
              {ideName} {pluginOrExtension}: {ideInstallationStatus.error}
              {'\n'}Please restart your IDE and try again.
            </Text>
          ),
        },
      ]
    }

    if (ideInstallationStatus.installed) {
      if (ideClient && ideClient.type === 'connected') {
        if (
          ideInstallationStatus.installedVersion !==
          ideClient.serverInfo?.version
        ) {
          return [
            {
              label: 'IDE',
              value: `Connected to ${ideName} ${pluginOrExtension} version ${ideInstallationStatus.installedVersion} (server version: ${ideClient.serverInfo?.version})`,
            },
          ]
        }
        return [
          {
            label: 'IDE',
            value: `Connected to ${ideName} ${pluginOrExtension} version ${ideInstallationStatus.installedVersion}`,
          },
        ]
      }
      return [
        {
          label: 'IDE',
          value: `Installed ${ideName} ${pluginOrExtension}`,
        },
      ]
    }
  } else if (ideClient) {
    const ideName = ideClientName ?? 'IDE'
    if (ideClient.type === 'connected') {
      return [
        {
          label: 'IDE',
          value: `Connected to ${ideName} extension`,
        },
      ]
    }
    return [
      {
        label: 'IDE',
        value: `${color('error', theme)(figures.cross)} Not connected to ${ideName}`,
      },
    ]
  }

  return []
}
