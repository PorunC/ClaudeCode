import { feature } from 'bun:bundle'
import { getLocalISODate } from '../constants/common.js'
import type { Message } from '../types/message.js'
import {
  getKairosActive,
  getLastEmittedDate,
  setLastEmittedDate,
} from './state.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const sessionTranscriptModule = feature('KAIROS')
  ? (require('../services/sessionTranscript/sessionTranscript.js') as {
      flushOnDateChange?: (messages: Message[], currentDate: string) => void
    })
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

export type DateChangeAttachment = {
  type: 'date_change'
  newDate: string
}

/** Compose the one-time date transition attachment and optional KAIROS flush. */
export function getDateChangeAttachments(
  messages: Message[] | undefined,
): DateChangeAttachment[] {
  const currentDate = getLocalISODate()
  const lastDate = getLastEmittedDate()

  if (lastDate === null) {
    setLastEmittedDate(currentDate)
    return []
  }

  if (currentDate === lastDate) return []

  setLastEmittedDate(currentDate)
  if (feature('KAIROS') && getKairosActive() && messages !== undefined) {
    sessionTranscriptModule?.flushOnDateChange(messages, currentDate)
  }

  return [{ type: 'date_change', newDate: currentDate }]
}
