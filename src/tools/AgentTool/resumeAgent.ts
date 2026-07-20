import {
  resumeAgentBackground as resumeAgentBackgroundCore,
  type ResumeAgentParams,
  type ResumeAgentResult,
} from './resumeAgentCore.js'

export type {
  ResumeAgentParams,
  ResumeAgentResult,
  ResumeAgentRuntime,
} from './resumeAgentCore.js'

/** Preserve the historical one-argument resume entrypoint. */
export async function resumeAgentBackground(
  params: ResumeAgentParams,
): Promise<ResumeAgentResult> {
  const { assembleToolPool } = await import('../../tools.js')
  return resumeAgentBackgroundCore(params, { assembleToolPool })
}
