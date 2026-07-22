import {
  createSubmitFeedback,
  type FeedbackSubmissionResult,
} from '../application/feedback/submitFeedback.js'
import { sendFeedbackRequest } from '../infrastructure/feedback/feedbackClient.js'
import { isEssentialTrafficOnly } from '../utils/privacyLevel.js'

export const submitFeedback = createSubmitFeedback({
  isEssentialTrafficOnly,
  send: sendFeedbackRequest,
})

export type { FeedbackSubmissionResult }
