import { changeSessionColorUseCase } from '../../bootstrap/sessionColorCommand.js'
import { runColorCommand } from '../../presentation/commands/color.js'
import type { ToolUseContext } from '../../Tool.js'
import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'

/** Compatibility composition point for the lazy-loaded color command. */
export async function call(
  onDone: LocalJSXCommandOnDone,
  context: ToolUseContext & LocalJSXCommandContext,
  args: string,
): Promise<null> {
  return runColorCommand(
    changeSessionColorUseCase,
    onDone,
    context,
    args,
  )
}
