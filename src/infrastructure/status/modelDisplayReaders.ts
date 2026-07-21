import type { ModelDisplayDependencies } from '../../application/status/loadModelDisplay.js'
import { isClaudeAISubscriber } from '../../utils/auth.js'
import {
  getClaudeAiUserDefaultModelDescription,
  modelDisplayString,
} from '../../utils/model/model.js'

/** Adapt legacy auth and model readers for the model display use case. */
export const modelDisplayReaders: ModelDisplayDependencies = {
  getModelDisplayString: modelDisplayString,
  isClaudeAISubscriber,
  getClaudeAiUserDefaultModelDescription,
}
