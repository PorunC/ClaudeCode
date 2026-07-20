import {
  loadSessionPreview,
  type LoadSessionPreviewUseCase,
} from '../application/session/loadSessionPreview.js'
import { loadSessionPreviewLog } from '../infrastructure/session/sessionPreview.js'
import { getAllBaseTools } from '../tools.js'

/** Production transcript loader for the session preview UI. */
export const loadSessionPreviewUseCase: LoadSessionPreviewUseCase = log =>
  loadSessionPreview({ loadFullLog: loadSessionPreviewLog }, log)

/** Resolve preview tools lazily when the preview is first rendered. */
export const getSessionPreviewTools = getAllBaseTools
