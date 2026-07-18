import type { EnsureTeleportPrerequisites } from '../application/teleport/prerequisites.js'
import { ensureTeleportPrerequisites } from '../application/teleport/prerequisites.js'
import { getTeleportPrerequisiteErrors } from '../infrastructure/teleport/prerequisites.js'
import type { Root } from '../ink.js'
import { presentTeleportPrerequisiteErrors } from '../presentation/teleport/TeleportError.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { gracefulShutdownSync } from '../utils/gracefulShutdown.js'

/** Compose teleport prerequisite detection, presentation, logging, and exit behavior. */
export function createTeleportPrerequisiteCheck(
  root: Root,
): EnsureTeleportPrerequisites {
  return errorsToIgnore =>
    ensureTeleportPrerequisites(
      {
        detectErrors: getTeleportPrerequisiteErrors,
        presentErrors: ignored =>
          presentTeleportPrerequisiteErrors(
            root,
            {
              detectErrors: getTeleportPrerequisiteErrors,
              onCancel: () => gracefulShutdownSync(0),
            },
            ignored,
          ),
        logDetected: (errors, ignored) =>
          logEvent('tengu_teleport_errors_detected', {
            error_types: Array.from(errors).join(
              ',',
            ) as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
            errors_ignored: Array.from(ignored).join(
              ',',
            ) as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
          }),
        logResolved: errors =>
          logEvent('tengu_teleport_errors_resolved', {
            error_types: Array.from(errors).join(
              ',',
            ) as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
          }),
      },
      errorsToIgnore,
    )
}
