export type AddLineNumbersInput = {
  content: string
  startLine: number
}

export function formatLineNumbers(
  { content, startLine }: AddLineNumbersInput,
  compact: boolean,
): string {
  if (!content) return ''

  const lines = content.split(/\r?\n/)
  if (compact) {
    return lines
      .map((line, index) => `${index + startLine}\t${line}`)
      .join('\n')
  }

  return lines
    .map((line, index) => {
      const numStr = String(index + startLine)
      if (numStr.length >= 6) return `${numStr}\u2192${line}`
      return `${numStr.padStart(6, ' ')}\u2192${line}`
    })
    .join('\n')
}

export function stripLineNumberPrefix(line: string): string {
  const match = line.match(/^\s*\d+[\u2192\t](.*)$/)
  return match?.[1] ?? line
}
