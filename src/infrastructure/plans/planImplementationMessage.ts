import type { UserMessage } from '../../types/message.js'
import {
  createUserMessage,
  type CreateUserMessageInput,
} from '../messages/createUserMessage.js'

export type PlanImplementationMessage = UserMessage & {
  planContent: string
}

export type PlanImplementationMessageDependencies = {
  createMessage(input: CreateUserMessageInput): UserMessage
}

const defaultDependencies: PlanImplementationMessageDependencies = {
  createMessage: createUserMessage,
}

/** Create the user-message envelope consumed by the post-clear REPL turn. */
export function createPlanImplementationMessage(
  content: string,
  planContent: string,
  dependencies: PlanImplementationMessageDependencies = defaultDependencies,
): PlanImplementationMessage {
  return {
    ...dependencies.createMessage({ content }),
    planContent,
  }
}
