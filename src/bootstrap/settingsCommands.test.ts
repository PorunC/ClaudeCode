import { describe, expect, test } from 'bun:test'
import { call as configCall } from '../commands/config/config.js'
import { call as statusCall } from '../commands/status/status.js'
import { call as usageCall } from '../commands/usage/usage.js'
import { loadOutputStyleCatalog } from './outputStyleCatalog.js'
import { loadSettingsDiagnostics } from './settingsDiagnostics.js'
import { loadSettingsIDEStatus } from './settingsIdeStatus.js'
import { loadSettingsModelDisplay } from './settingsModelDisplay.js'
import { loadSettingsPrimaryStatus } from './settingsPrimaryStatus.js'
import { loadSettingsSandboxStatus } from './settingsSandboxStatus.js'
import { loadSettingsSources } from './settingsSources.js'
import {
  configSettingsCommandCall,
  statusSettingsCommandCall,
  usageSettingsCommandCall,
} from './settingsCommands.js'

describe('Settings command composition', () => {
  test('preserves every lazy command call through its compatibility facade', () => {
    expect(configCall).toBe(configSettingsCommandCall)
    expect(statusCall).toBe(statusSettingsCommandCall)
    expect(usageCall).toBe(usageSettingsCommandCall)
  })

  test('binds production loaders once and threads them through Settings', async () => {
    const [bootstrapSource, settingsSource, configSource] = await Promise.all([
      Bun.file(new URL('./settingsCommands.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../components/Settings/SettingsPanel.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../components/Settings/Config.tsx', import.meta.url),
      ).text(),
    ])

    expect(bootstrapSource).toContain('createSettingsCommandCall')
    expect(bootstrapSource).toContain("'Config'")
    expect(bootstrapSource).toContain("'Status'")
    expect(bootstrapSource).toContain("'Usage'")
    expect(bootstrapSource).toContain('settingsCommandDependencies')
    expect(bootstrapSource).toContain('loadSettingsIDEStatus')
    expect(bootstrapSource).toContain('loadSettingsModelDisplay')
    expect(bootstrapSource).toContain('loadSettingsPrimaryStatus')
    expect(bootstrapSource).toContain('loadSettingsSandboxStatus')
    expect(bootstrapSource).toContain('loadSettingsSources')
    expect(bootstrapSource).toContain('loadSettingsDiagnostics')
    expect(bootstrapSource).toContain('loadOutputStyleCatalog')
    expect(settingsSource).toContain(
      'loadSettingsDiagnostics().catch(() => [])',
    )
    expect(settingsSource).not.toContain('buildDiagnostics')
    expect(settingsSource).toContain(
      'loadOutputStyleCatalog={loadOutputStyleCatalog}',
    )
    expect(settingsSource).toContain(
      'loadIDEStatus={loadIDEStatus}',
    )
    expect(settingsSource).toContain(
      'loadModelDisplay={loadModelDisplay}',
    )
    expect(settingsSource).toContain(
      'loadPrimaryStatus={loadPrimaryStatus}',
    )
    expect(settingsSource).toContain(
      'loadSandboxStatus={loadSandboxStatus}',
    )
    expect(settingsSource).toContain(
      'loadSettingsSources={loadSettingsSources}',
    )
    expect(settingsSource).not.toContain('loadIDEStatus()')
    expect(settingsSource).not.toContain('loadModelDisplay()')
    expect(settingsSource).not.toContain('loadPrimaryStatus()')
    expect(settingsSource).not.toContain('loadSandboxStatus()')
    expect(settingsSource).not.toContain('loadSettingsSources()')
    expect(configSource).toContain(
      "from '../../presentation/settings/OutputStylePicker.js'",
    )
    expect(configSource).toContain(
      'loadCatalog={loadOutputStyleCatalog}',
    )
    expect(configSource).not.toContain("from '../OutputStylePicker.js'")

    const element = await configSettingsCommandCall(
      () => {},
      {} as never,
      '',
    )
    if (!element || typeof element !== 'object' || !('props' in element)) {
      throw new Error('expected composed Settings element')
    }
    expect(element.props.loadOutputStyleCatalog).toBe(
      loadOutputStyleCatalog,
    )
    expect(element.props.loadIDEStatus).toBe(loadSettingsIDEStatus)
    expect(element.props.loadModelDisplay).toBe(loadSettingsModelDisplay)
    expect(element.props.loadPrimaryStatus).toBe(loadSettingsPrimaryStatus)
    expect(element.props.loadSandboxStatus).toBe(loadSettingsSandboxStatus)
    expect(element.props.loadSettingsSources).toBe(loadSettingsSources)
    expect(element.props.loadSettingsDiagnostics).toBe(
      loadSettingsDiagnostics,
    )
  })
})
