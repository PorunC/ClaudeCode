import { feature } from 'bun:bundle'
import { buildYoloRejectionMessage as formatYoloRejectionMessage } from '../domain/permissions/rejectionMessages.js'

export function buildYoloRejectionMessage(reason: string): string {
  return formatYoloRejectionMessage(
    reason,
    feature('BASH_CLASSIFIER') ? true : false,
  )
}
