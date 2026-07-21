export type StartupMigration = () => void

export type StartupMigrationDependencies = {
  getMigrationVersion(): number | undefined
  setMigrationVersion(version: number): void
  synchronousMigrations: readonly StartupMigration[]
  classifierMigration?: StartupMigration
  internalMigration?: StartupMigration
  migrateChangelog(): Promise<void>
}

/** The version used to decide whether the synchronous startup migrations run. */
export const CURRENT_MIGRATION_VERSION = 11

/** Run ordered startup migrations and schedule the non-blocking changelog migration. */
export function runStartupMigrations(
  dependencies: StartupMigrationDependencies,
  currentVersion = CURRENT_MIGRATION_VERSION,
): void {
  if (dependencies.getMigrationVersion() !== currentVersion) {
    for (const migration of dependencies.synchronousMigrations) {
      migration()
    }
    dependencies.classifierMigration?.()
    dependencies.internalMigration?.()
    dependencies.setMigrationVersion(currentVersion)
  }

  void dependencies.migrateChangelog().catch(() => {
    // A failed async migration is retried during the next startup.
  })
}
