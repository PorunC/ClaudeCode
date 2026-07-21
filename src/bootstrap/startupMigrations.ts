import { feature } from 'bun:bundle'
import {
  runStartupMigrations,
  type StartupMigrationDependencies,
} from '../application/startup/runMigrations.js'
import { migrateAutoUpdatesToSettings } from '../migrations/migrateAutoUpdatesToSettings.js'
import { migrateBypassPermissionsAcceptedToSettings } from '../migrations/migrateBypassPermissionsAcceptedToSettings.js'
import { migrateEnableAllProjectMcpServersToSettings } from '../migrations/migrateEnableAllProjectMcpServersToSettings.js'
import { migrateFennecToOpus } from '../migrations/migrateFennecToOpus.js'
import { migrateLegacyOpusToCurrent } from '../migrations/migrateLegacyOpusToCurrent.js'
import { migrateOpusToOpus1m } from '../migrations/migrateOpusToOpus1m.js'
import { migrateReplBridgeEnabledToRemoteControlAtStartup } from '../migrations/migrateReplBridgeEnabledToRemoteControlAtStartup.js'
import { migrateSonnet1mToSonnet45 } from '../migrations/migrateSonnet1mToSonnet45.js'
import { migrateSonnet45ToSonnet46 } from '../migrations/migrateSonnet45ToSonnet46.js'
import { resetAutoModeOptInForDefaultOffer } from '../migrations/resetAutoModeOptInForDefaultOffer.js'
import { resetProToOpusDefault } from '../migrations/resetProToOpusDefault.js'
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js'
import { migrateChangelogFromConfig } from '../utils/releaseNotes.js'

const synchronousMigrations: StartupMigrationDependencies['synchronousMigrations'] = [
  migrateAutoUpdatesToSettings,
  migrateBypassPermissionsAcceptedToSettings,
  migrateEnableAllProjectMcpServersToSettings,
  resetProToOpusDefault,
  migrateSonnet1mToSonnet45,
  migrateLegacyOpusToCurrent,
  migrateSonnet45ToSonnet46,
  migrateOpusToOpus1m,
  migrateReplBridgeEnabledToRemoteControlAtStartup,
]

const classifierMigration = feature('TRANSCRIPT_CLASSIFIER')
  ? resetAutoModeOptInForDefaultOffer
  : undefined

const internalMigration = "external" === 'ant'
  ? migrateFennecToOpus
  : undefined

const dependencies: StartupMigrationDependencies = {
  getMigrationVersion: () => getGlobalConfig().migrationVersion,
  setMigrationVersion: version => {
    saveGlobalConfig(previous =>
      previous.migrationVersion === version
        ? previous
        : { ...previous, migrationVersion: version },
    )
  },
  synchronousMigrations,
  classifierMigration,
  internalMigration,
  migrateChangelog: migrateChangelogFromConfig,
}

/** Compose startup migrations with the production config and migration adapters. */
export function runMigrations(): void {
  runStartupMigrations(dependencies)
}
