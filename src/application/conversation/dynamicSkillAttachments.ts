export type DynamicSkillDirectoryEntry = Readonly<{
  name: string
  isDirectory(): boolean
  isSymbolicLink(): boolean
}>

export type DynamicSkillAttachment = {
  type: 'dynamic_skill'
  skillDir: string
  skillNames: string[]
  displayPath: string
}

export type DynamicSkillAttachmentDependencies = Readonly<{
  readDirectory(
    skillDirectory: string,
  ): Promise<readonly DynamicSkillDirectoryEntry[]>
  assertSkillFile(skillDirectory: string, skillName: string): Promise<void>
  getDisplayPath(skillDirectory: string): string
}>

/** Discover changed skill directories and consume their trigger set. */
export async function getDynamicSkillAttachments(
  triggerDirectories: Set<string> | undefined,
  dependencies: DynamicSkillAttachmentDependencies,
): Promise<DynamicSkillAttachment[]> {
  if (!triggerDirectories || triggerDirectories.size === 0) return []

  const perDirectoryResults = await Promise.all(
    Array.from(triggerDirectories).map(async skillDirectory => {
      try {
        const entries = await dependencies.readDirectory(skillDirectory)
        const candidates = entries
          .filter(entry => entry.isDirectory() || entry.isSymbolicLink())
          .map(entry => entry.name)
        const checked = await Promise.all(
          candidates.map(async skillName => {
            try {
              await dependencies.assertSkillFile(skillDirectory, skillName)
              return skillName
            } catch {
              return null
            }
          }),
        )
        return {
          skillDirectory,
          skillNames: checked.filter(
            (skillName): skillName is string => skillName !== null,
          ),
        }
      } catch {
        return { skillDirectory, skillNames: [] }
      }
    }),
  )

  const attachments: DynamicSkillAttachment[] = []
  for (const { skillDirectory, skillNames } of perDirectoryResults) {
    if (skillNames.length === 0) continue
    attachments.push({
      type: 'dynamic_skill',
      skillDir: skillDirectory,
      skillNames,
      displayPath: dependencies.getDisplayPath(skillDirectory),
    })
  }

  triggerDirectories.clear()
  return attachments
}
