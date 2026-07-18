import React from 'react'
import type { TeleportLocalErrorType } from '../application/teleport/prerequisites.js'
import { getTeleportPrerequisiteErrors } from '../infrastructure/teleport/prerequisites.js'
import {
  TeleportError as TeleportErrorPresentation,
  type TeleportErrorProps as TeleportErrorPresentationProps,
} from '../presentation/teleport/TeleportError.js'
import { gracefulShutdownSync } from '../utils/gracefulShutdown.js'

export type { TeleportLocalErrorType } from '../application/teleport/prerequisites.js'
export { getTeleportPrerequisiteErrors as getTeleportErrors } from '../infrastructure/teleport/prerequisites.js'

export type TeleportErrorProps = Omit<
  TeleportErrorPresentationProps,
  'detectErrors' | 'onCancel'
> & {
  errorsToIgnore?: ReadonlySet<TeleportLocalErrorType>
}

const cancelTeleport = () => gracefulShutdownSync(0)

/** Compatibility facade for callers using the former component entrypoint. */
export function TeleportError(props: TeleportErrorProps): React.ReactNode {
  return (
    <TeleportErrorPresentation
      {...props}
      detectErrors={getTeleportPrerequisiteErrors}
      onCancel={cancelTeleport}
    />
  )
}
