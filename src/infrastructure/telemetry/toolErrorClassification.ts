import { classifyErrorDescriptor } from '../../shared/errors/classifyError.js'
import {
  getErrnoCode,
  TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../../utils/errors.js'

/** Classify a tool error into the stable, telemetry-safe error vocabulary. */
export function classifyToolError(error: unknown): string {
  const isError = error instanceof Error
  return classifyErrorDescriptor({
    isError,
    telemetryMessage:
      error instanceof TelemetrySafeError_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS
        ? error.telemetryMessage
        : undefined,
    errnoCode: isError ? getErrnoCode(error) : undefined,
    name: isError ? error.name : undefined,
  })
}
