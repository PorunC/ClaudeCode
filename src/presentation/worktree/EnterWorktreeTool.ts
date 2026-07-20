import { z } from 'zod/v4'
import type { MidSessionWorktreeEntryUseCase } from '../../application/worktree/enterMidSessionWorktree.js'
import { validateWorktreeSlug } from '../../domain/worktree/worktreeSlug.js'
import type { Tool } from '../../Tool.js'
import { buildTool, type ToolDef } from '../../Tool.js'
import { ENTER_WORKTREE_TOOL_NAME } from '../../tools/EnterWorktreeTool/constants.js'
import { getEnterWorktreeToolPrompt } from '../../tools/EnterWorktreeTool/prompt.js'
import {
  renderToolResultMessage,
  renderToolUseMessage,
} from '../../tools/EnterWorktreeTool/UI.js'
import { lazySchema } from '../../utils/lazySchema.js'
import type { Output } from './enterWorktreeToolOutput.js'

const inputSchema = lazySchema(() =>
  z.strictObject({
    name: z
      .string()
      .superRefine((slug, context) => {
        try {
          validateWorktreeSlug(slug)
        } catch (error) {
          context.addIssue({
            code: 'custom',
            message: (error as Error).message,
          })
        }
      })
      .optional()
      .describe(
        'Optional name for the worktree. Each "/"-separated segment may contain only letters, digits, dots, underscores, and dashes; max 64 chars total. A random name is generated if not provided.',
      ),
  }),
)
type InputSchema = ReturnType<typeof inputSchema>

const outputSchema = lazySchema(() =>
  z.object({
    worktreePath: z.string(),
    worktreeBranch: z.string().optional(),
    message: z.string(),
  }),
)
type OutputSchema = ReturnType<typeof outputSchema>

export type { Output } from './enterWorktreeToolOutput.js'

/** Adapt the EnterWorktree tool contract to the mid-session entry use case. */
export function createEnterWorktreeTool(
  worktreeEntry: MidSessionWorktreeEntryUseCase,
): Tool<InputSchema, Output> {
  return buildTool({
    name: ENTER_WORKTREE_TOOL_NAME,
    searchHint: 'create an isolated git worktree and switch into it',
    maxResultSizeChars: 100_000,
    async description() {
      return 'Creates an isolated worktree (via git or configured hooks) and switches the session into it'
    },
    async prompt() {
      return getEnterWorktreeToolPrompt()
    },
    get inputSchema(): InputSchema {
      return inputSchema()
    },
    get outputSchema(): OutputSchema {
      return outputSchema()
    },
    userFacingName() {
      return 'Creating worktree'
    },
    shouldDefer: true,
    toAutoClassifierInput(input) {
      return input.name ?? ''
    },
    renderToolUseMessage,
    renderToolResultMessage,
    async call(input) {
      const { session } = await worktreeEntry.enter({ name: input.name })
      const branchInfo = session.worktreeBranch
        ? ` on branch ${session.worktreeBranch}`
        : ''

      return {
        data: {
          worktreePath: session.worktreePath,
          worktreeBranch: session.worktreeBranch,
          message: `Created worktree at ${session.worktreePath}${branchInfo}. The session is now working in the worktree. Use ExitWorktree to leave mid-session, or exit the session to be prompted.`,
        },
      }
    },
    mapToolResultToToolResultBlockParam({ message }, toolUseID) {
      return {
        type: 'tool_result',
        content: message,
        tool_use_id: toolUseID,
      }
    },
  } satisfies ToolDef<InputSchema, Output>)
}
