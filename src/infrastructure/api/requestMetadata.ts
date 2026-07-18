export type ApiRequestMetadataInput = {
  extra: Record<string, unknown>
  deviceId: string
  accountUuid: string
  sessionId: string
}

type Stringify = (value: unknown) => string

/** Build the metadata wire shape without reading runtime or persisted state. */
export function createApiRequestMetadata(
  { extra, deviceId, accountUuid, sessionId }: ApiRequestMetadataInput,
  stringify: Stringify = JSON.stringify,
): { user_id: string } {
  return {
    user_id: stringify({
      ...extra,
      device_id: deviceId,
      account_uuid: accountUuid,
      session_id: sessionId,
    }),
  }
}
