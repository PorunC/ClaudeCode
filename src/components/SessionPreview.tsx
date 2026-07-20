import * as React from 'react'
import {
  getSessionPreviewTools,
  loadSessionPreviewUseCase,
} from '../bootstrap/sessionPreview.js'
import {
  SessionPreview as SessionPreviewView,
  type SessionPreviewProps,
} from '../presentation/session/SessionPreview.js'

export type { SessionPreviewProps } from '../presentation/session/SessionPreview.js'

/** Compatibility composition wrapper for the restored preview import path. */
export function SessionPreview(props: SessionPreviewProps): React.ReactNode {
  return (
    <SessionPreviewView
      {...props}
      loadLog={loadSessionPreviewUseCase}
      getTools={getSessionPreviewTools}
    />
  )
}
