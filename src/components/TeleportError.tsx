import React from 'react'
import type { TeleportLocalErrorType } from '../application/teleport/prerequisites.js'
import {
  cancelTeleportPrerequisiteFlow,
  getTeleportErrors,
} from '../bootstrap/teleportPrerequisites.js'
import {
  TeleportError as TeleportErrorPresentation,
  type TeleportErrorProps as TeleportErrorPresentationProps,
} from '../presentation/teleport/TeleportError.js'

export type { TeleportLocalErrorType } from '../application/teleport/prerequisites.js'
export { getTeleportErrors } from '../bootstrap/teleportPrerequisites.js'

export type TeleportErrorProps = Omit<
  TeleportErrorPresentationProps,
  'detectErrors' | 'onCancel'
> & {
  errorsToIgnore?: ReadonlySet<TeleportLocalErrorType>
}

/** Compatibility facade for callers using the former component entrypoint. */
export function TeleportError(props: TeleportErrorProps): React.ReactNode {
  return (
    <TeleportErrorPresentation
      {...props}
      detectErrors={getTeleportErrors}
      onCancel={cancelTeleportPrerequisiteFlow}
    />
  )
}
