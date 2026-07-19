import type { CommandIdentity } from '../../domain/commands/commandIdentity.js'
import { getCommand, hasCommand } from './commandLookup.js'

/** Resolve an agent frontmatter skill against command and plugin names. */
export function resolveAgentSkill<Command extends CommandIdentity>(
  skillName: string,
  allSkills: readonly Command[],
  agentType: string,
): Command | null {
  if (hasCommand(skillName, allSkills)) {
    return getCommand(skillName, allSkills)
  }

  const pluginPrefix = agentType.split(':')[0]
  if (pluginPrefix) {
    const qualifiedName = `${pluginPrefix}:${skillName}`
    if (hasCommand(qualifiedName, allSkills)) {
      return getCommand(qualifiedName, allSkills)
    }
  }

  const suffix = `:${skillName}`
  const suffixMatch = allSkills.find(command => command.name.endsWith(suffix))
  return suffixMatch ? getCommand(suffixMatch.name, allSkills) : null
}
